import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors, HIT, radius, space, type } from "../../constants/dashboardTheme";
import { DUE_WINDOW_DAYS, type DueItem } from "../../hooks/use-dashboard-data";
import { formatDateShort, formatDateWithDay, formatRelativeDays } from "../../utils/format";
import { toneColors } from "./DashboardHeader";
import { AnimatedAmount, Card, PressableScale } from "./primitives";
import { useMoney } from "./privacy";

const MAX_ROWS = 4;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

interface UpNextCardProps {
  dues: DueItem[];
  duesTotal: number;
  overdueTotal: number;
  nextBeyondWindow: DueItem | null;
  onOpenCalendar: () => void;
  onOpenItem: (item: DueItem) => void;
}

/** Everything due in the next 15 days, on one glass panel. */
export default function UpNextCard({
  dues,
  duesTotal,
  overdueTotal,
  nextBeyondWindow,
  onOpenCalendar,
  onOpenItem,
}: UpNextCardProps) {
  const money = useMoney();
  const hasDues = dues.length > 0;
  const shown = dues.slice(0, MAX_ROWS);
  const more = dues.length - shown.length;

  return (
    <Card padded={false} style={styles.panel}>
      <PressableScale
        onPress={onOpenCalendar}
        style={styles.panelHead}
        accessibilityLabel={`Next ${DUE_WINDOW_DAYS} days: ${hasDues ? `${money.spoken(duesTotal)} due` : "nothing due"}`}
        accessibilityHint="Opens the payment calendar"
      >
        <Text style={styles.panelTitle}>Next {DUE_WINDOW_DAYS} days</Text>
        {hasDues ? <AnimatedAmount value={duesTotal} format={money.exact} style={styles.panelTotal} /> : null}
        <Ionicons name="chevron-forward" size={15} color={colors.textMuted} />
      </PressableScale>

      {overdueTotal > 0 ? (
        <Text style={styles.overdue}>Plus {money.exact(overdueTotal)} overdue</Text>
      ) : null}

      {hasDues ? (
        <>
          {shown.map((item, i) => (
            <DueRow key={item.key} item={item} first={i === 0} onPress={() => onOpenItem(item)} />
          ))}
          {more > 0 ? (
            <PressableScale onPress={onOpenCalendar} style={styles.moreRow} accessibilityRole="link">
              <Text style={styles.moreText}>+{more} more in the calendar</Text>
              <Ionicons name="chevron-forward" size={14} color={colors.indigo} />
            </PressableScale>
          ) : null}
        </>
      ) : (
        <View style={styles.clear}>
          <Ionicons name="checkmark-circle-outline" size={24} color={colors.primaryFill} />
          <Text style={styles.clearText}>
            {nextBeyondWindow
              ? `Nothing due. Next is ${nextBeyondWindow.name}, ${money.exact(nextBeyondWindow.amount)} on ${formatDateShort(nextBeyondWindow.date)}.`
              : "Nothing due, and no upcoming payments scheduled."}
          </Text>
        </View>
      )}
    </Card>
  );
}

// ── Agenda row ──────────────────────────────────────────────────────────────

function DueRow({ item, first, onPress }: { item: DueItem; first: boolean; onPress: () => void }) {
  const money = useMoney();
  const tone = toneColors[item.tone];
  const relative = formatRelativeDays(item.daysLeft);
  const isUrgent = item.daysLeft <= 1;

  return (
    <PressableScale
      onPress={onPress}
      style={[styles.row, !first && styles.rowDivider]}
      accessibilityLabel={`${item.name}, ${item.meta}, ${money.spoken(item.amount)}, due ${formatDateWithDay(item.date)}, ${relative}`}
      accessibilityHint={item.kind === "insurance" ? "Opens insurance policies" : "Opens loan details"}
    >
      <View style={[styles.dateTile, isUrgent && styles.dateTileUrgent]}>
        <Text style={styles.dateDay}>{item.date.getDate()}</Text>
        <Text style={styles.dateWeekday}>{MONTHS[item.date.getMonth()]}</Text>
      </View>
      <View style={styles.rowBody}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {item.name}
        </Text>
        <Text style={styles.rowMeta} numberOfLines={1}>
          {item.meta}
        </Text>
      </View>
      <View style={styles.rowTrail}>
        <Text style={styles.rowAmount} numberOfLines={1}>
          {money.exact(item.amount)}
        </Text>
        <View style={[styles.relChip, { backgroundColor: tone.soft }, isUrgent && styles.relChipUrgent]}>
          {isUrgent ? (
            <Ionicons name="flash" size={10} color={tone.text} style={{ marginRight: 2 }} />
          ) : null}
          <Text style={[styles.relText, { color: tone.text, fontWeight: isUrgent ? "700" : "500" }]}>
            {relative}
          </Text>
        </View>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  panel: {
    paddingHorizontal: space.lg + 2,
    paddingBottom: space.xs,
  },
  panelHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
    minHeight: HIT + 6,
  },
  panelTitle: {
    ...type.headline,
    fontWeight: "500",
    fontSize: 16,
    color: colors.text,
    flex: 1,
  },
  panelTotal: {
    ...type.amount,
    fontSize: 16,
    color: colors.text,
  },
  overdue: {
    ...type.label,
    fontWeight: "500",
    color: colors.danger,
    marginBottom: space.sm,
  },
  clear: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingTop: space.xs,
    paddingBottom: space.lg,
  },
  clearText: {
    ...type.body,
    fontWeight: "400",
    color: colors.textSecondary,
    flex: 1,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    minHeight: 64,
    paddingVertical: space.sm + 2,
  },
  rowDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.borderStrong,
  },
  dateTile: {
    width: 44,
    height: 44,
    borderRadius: 13,
    backgroundColor: colors.surfaceSunken,
    alignItems: "center",
    justifyContent: "center",
  },
  dateTileUrgent: {
    borderWidth: 1,
    borderColor: colors.warning,
  },
  dateDay: {
    fontSize: 16,
    lineHeight: 18,
    fontWeight: "600",
    color: colors.text,
    fontVariant: ["tabular-nums"],
  },
  dateWeekday: {
    fontSize: 11,
    lineHeight: 13,
    color: colors.textSecondary,
  },
  rowBody: {
    flex: 1,
    minWidth: 0,
  },
  rowTitle: {
    ...type.body,
    fontWeight: "500",
    color: colors.text,
  },
  rowMeta: {
    ...type.caption,
    fontWeight: "500",
    color: colors.textMuted,
    marginTop: 2,
  },
  rowTrail: {
    alignItems: "flex-end",
    gap: 4,
  },
  rowAmount: {
    ...type.amountSmall,
    color: colors.text,
  },
  relChip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: space.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  relChipUrgent: {
    paddingHorizontal: space.sm + 2,
  },
  relText: {
    ...type.caption,
    fontSize: 11,
    lineHeight: 14,
  },
  moreRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    minHeight: HIT,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.borderStrong,
  },
  moreText: {
    ...type.label,
    color: colors.indigo,
  },
});
