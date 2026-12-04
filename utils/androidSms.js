import AsyncStorage from '@react-native-async-storage/async-storage';
import { NativeEventEmitter, NativeModules, PermissionsAndroid, Platform } from 'react-native';
import { classifyCategoryOffline } from './classifier';
import { addTransaction, getSupabaseConfig, getTransactions } from './transactions';

const { SmsSyncModule } = NativeModules;

const SMS_SYNC_ENABLED_KEY = '@android_sms_sync_enabled';
const SMS_LAST_SYNC_KEY = '@android_sms_last_sync_time';
const SMS_IMPORTED_IDS_KEY = '@android_sms_imported_ids';

const DEFAULT_LOOKBACK_DAYS = 7;

export const isAndroidSmsSupported = () =>
  Platform.OS === 'android' && !!SmsSyncModule;

export const hasSmsPermissions = async () => {
  if (Platform.OS !== 'android') return false;
  try {
    const read = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_SMS);
    const receive = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.RECEIVE_SMS);
    return read && receive;
  } catch {
    return false;
  }
};

export const requestSmsPermissions = async () => {
  if (Platform.OS !== 'android') return false;
  try {
    const granted = await PermissionsAndroid.requestMultiple([
      PermissionsAndroid.PERMISSIONS.READ_SMS,
      PermissionsAndroid.PERMISSIONS.RECEIVE_SMS,
    ]);
    const ok =
      granted[PermissionsAndroid.PERMISSIONS.READ_SMS] === PermissionsAndroid.RESULTS.GRANTED &&
      granted[PermissionsAndroid.PERMISSIONS.RECEIVE_SMS] === PermissionsAndroid.RESULTS.GRANTED;
    if (ok) {
      await AsyncStorage.setItem(SMS_SYNC_ENABLED_KEY, 'true');
    }
    return ok;
  } catch {
    return false;
  }
};

export const getSmsAutoSyncEnabled = async () => {
  try {
    const val = await AsyncStorage.getItem(SMS_SYNC_ENABLED_KEY);
    return val === 'true';
  } catch {
    return false;
  }
};

export const setSmsAutoSyncEnabled = async (enabled) => {
  await AsyncStorage.setItem(SMS_SYNC_ENABLED_KEY, enabled ? 'true' : 'false');
};

export const getSmsLastSyncTime = async () => {
  try {
    const val = await AsyncStorage.getItem(SMS_LAST_SYNC_KEY);
    return val ? parseInt(val, 10) : null;
  } catch {
    return null;
  }
};

const getImportedIdsSet = async () => {
  try {
    const raw = await AsyncStorage.getItem(SMS_IMPORTED_IDS_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
};

const saveImportedIdsSet = async (idSet) => {
  try {
    // Keep the most recent 1000 IDs to avoid unbounded storage growth.
    const arr = Array.from(idSet).slice(-1000);
    await AsyncStorage.setItem(SMS_IMPORTED_IDS_KEY, JSON.stringify(arr));
  } catch {
    // ignore
  }
};

/**
 * Parses an Indian bank / UPI / card SMS alert into a transaction object.
 * Returns null if the SMS is an OTP, promo, or not a clear financial alert.
 */
export const parseBankSms = (address, body, timestampMs) => {
  if (!body || typeof body !== 'string') return null;
  const text = body.trim();

  // Skip OTPs and verification codes
  if (/\b(?:otp|one[\s-]?time[\s-]?password|verification\s+code|do\s+not\s+share)\b/i.test(text)) {
    return null;
  }

  // Must contain a transaction verb / bank account indicator
  const hasDebitVerb = /\b(?:debited|spent|paid|withdrawn|sent|deducted|purchase|transferred)\b/i.test(text);
  const hasCreditVerb = /\b(?:credited|received|deposited|refund|cashback)\b/i.test(text);
  if (!hasDebitVerb && !hasCreditVerb) {
    return null;
  }

  // Extract amount anchored to Rs, INR, or ₹
  const amountRegex = /(?:rs\.?|inr|₹)\s*([0-9,]+(?:\.[0-9]{1,2})?)/i;
  const match = text.match(amountRegex);
  if (!match) return null;

  const amount = parseFloat(match[1].replace(/,/g, ''));
  if (!Number.isFinite(amount) || amount <= 0) return null;

  // Determine debit vs credit (prefer debit if both appear, e.g., "debited... ref")
  const type = hasCreditVerb && !hasDebitVerb ? 'credit' : 'debit';

  // Determine payment mode
  let mode = 'UPI';
  if (/\b(?:credit\s*card|cc\s+xx|card\s+(?:ending|xx|\*)|debit\s*card)\b/i.test(text)) {
    mode = 'Credit Card';
  } else if (/\bupi\b|vpa|@/i.test(text)) {
    mode = 'UPI';
  }

  // Extract merchant / counterparty description
  let description = '';
  const merchantPatterns = [
    /(?:at|to|towards|for|by|via)\s+([A-Za-z0-9][A-Za-z0-9\s.&@_-]{1,36}?)(?=\s+(?:on|via|using|ref|utr|upi|bal|avl|not\s+you|$|\.|,))/i,
    /(?:vpa|info)[:\s-]+([A-Za-z0-9@._-]{2,36})/i,
  ];
  for (const pat of merchantPatterns) {
    const m = text.match(pat);
    if (m && m[1]) {
      description = m[1].trim();
      break;
    }
  }
  if (!description) {
    description = address
      ? `${type === 'credit' ? 'Inflow' : 'Outflow'} (${address})`
      : `${type === 'credit' ? 'Inflow' : 'Outflow'} (SMS)`;
  }

  const ts = Number(timestampMs) || Date.now();
  const id = `sms-${ts}-${Math.round(amount * 100)}`;

  return {
    id,
    amount,
    type,
    category: classifyCategoryOffline(description, type),
    mode,
    date: new Date(ts).toISOString(),
    description,
    source: 'android_sms',
  };
};

let isSyncing = false;

export const syncAndroidSms = async ({ lookbackDays = DEFAULT_LOOKBACK_DAYS } = {}) => {
  if (!isAndroidSmsSupported()) {
    return { syncedCount: 0, scannedCount: 0, error: 'Android SMS module unavailable (needs EAS Android build).' };
  }
  if (isSyncing) {
    return { syncedCount: 0, scannedCount: 0 };
  }

  const permOk = await hasSmsPermissions();
  if (!permOk) {
    return { syncedCount: 0, scannedCount: 0, error: 'SMS permission not granted.' };
  }

  const { url, key } = await getSupabaseConfig();
  if (!url || !key) {
    return { syncedCount: 0, scannedCount: 0, error: 'Supabase is not configured.' };
  }

  isSyncing = true;
  try {
    const lastSync = await getSmsLastSyncTime();
    const fallbackSince = Date.now() - lookbackDays * 24 * 60 * 60 * 1000;
    const sinceMs = lastSync ? Math.max(lastSync - 60000, fallbackSince) : fallbackSince;

    const messages = await SmsSyncModule.readInboxSince(sinceMs);
    if (!Array.isArray(messages) || messages.length === 0) {
      await AsyncStorage.setItem(SMS_LAST_SYNC_KEY, String(Date.now()));
      return { syncedCount: 0, scannedCount: 0 };
    }

    const importedIds = await getImportedIdsSet();
    const existingTxs = await getTransactions(undefined, { strict: false }).catch(() => []);
    const existingIds = new Set((existingTxs || []).map((t) => String(t.id)));

    let syncedCount = 0;
    let maxTs = sinceMs;

    for (const msg of messages) {
      const msgTs = Number(msg.date) || 0;
      if (msgTs > maxTs) maxTs = msgTs;

      const parsed = parseBankSms(msg.address, msg.body, msgTs);
      if (!parsed) continue;
      if (importedIds.has(parsed.id) || existingIds.has(parsed.id)) continue;

      await addTransaction(parsed);
      importedIds.add(parsed.id);
      existingIds.add(parsed.id);
      syncedCount += 1;
    }

    await saveImportedIdsSet(importedIds);
    await AsyncStorage.setItem(SMS_LAST_SYNC_KEY, String(Math.max(maxTs, Date.now())));

    return { syncedCount, scannedCount: messages.length };
  } catch (err) {
    console.warn('Android SMS sync error:', err);
    return { syncedCount: 0, scannedCount: 0, error: err?.message || 'Failed to sync SMS.' };
  } finally {
    isSyncing = false;
  }
};

export const subscribeToIncomingSms = (onSynced) => {
  if (!isAndroidSmsSupported()) return () => {};
  const emitter = new NativeEventEmitter(SmsSyncModule);
  const sub = emitter.addListener('onSmsReceived', async (event) => {
    try {
      const enabled = await getSmsAutoSyncEnabled();
      if (!enabled) return;
      const parsed = parseBankSms(event?.address, event?.body, event?.date);
      if (!parsed) return;

      const importedIds = await getImportedIdsSet();
      if (importedIds.has(parsed.id)) return;

      await addTransaction(parsed);
      importedIds.add(parsed.id);
      await saveImportedIdsSet(importedIds);
      await AsyncStorage.setItem(SMS_LAST_SYNC_KEY, String(Date.now()));
      if (onSynced) onSynced(parsed);
    } catch (e) {
      console.warn('Real-time SMS sync error:', e);
    }
  });

  return () => sub.remove();
};
