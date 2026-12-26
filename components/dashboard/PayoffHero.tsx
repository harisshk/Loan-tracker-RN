import React, { useEffect, useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from "react-native-svg";
import { colors, space, type } from "../../constants/dashboardTheme";
import type { PortfolioTotals } from "../../hooks/use-dashboard-data";
import { formatMonthYear } from "../../utils/format";
import { AnimatedAmount, PressableScale } from "./primitives";
import { useMoney } from "./privacy";

const HEIGHT = 262;
/** Vertical band the curve is drawn in; the fill fades out below it. */
const CURVE_TOP = 92;
const CURVE_BOTTOM = 232;
const LABEL_WIDTH = 120;
const LABEL_HEIGHT = 40;

interface PayoffHeroProps {
  totals: PortfolioTotals;
  /** Projected principal after each monthly payment, today first. */
  curve: number[];
  onPress: () => void;
}

/** Total debt over a full-width curve of it falling to zero. */
export default function PayoffHero({ totals, curve, onPress }: PayoffHeroProps) {
  const money = useMoney();
  const reduceMotion = useReducedMotion();
  const [width, setWidth] = useState(0);
  const reveal = useSharedValue(0);
  const hasCurve = curve.length > 1 && curve[0] > 0 && !!totals.debtFreeDate;

  const { line, labelTop } = useMemo(() => {
    if (!hasCurve || width === 0) return { line: "", labelTop: 0 };
    const y = (balance: number) => CURVE_BOTTOM - (CURVE_BOTTOM - CURVE_TOP) * (balance / curve[0]);
    const last = curve.length - 1;
    const points = curve.map((b, i) => `${((i / last) * width).toFixed(1)} ${y(b).toFixed(1)}`);
    // The curve only falls, so clearing the label's left edge clears all of it.
    const at = Math.max(0, (1 - (LABEL_WIDTH + space.lg) / width) * last);
    const curveY = y(curve[Math.floor(at)]);
    return { line: `M${points.join("L")}`, labelTop: Math.max(0, curveY - LABEL_HEIGHT - space.sm) };
  }, [curve, hasCurve, width]);

  useEffect(() => {
    if (width === 0) return;
    reveal.value = reduceMotion ? width : withTiming(width, { duration: 900, easing: Easing.out(Easing.cubic) });
  }, [width, reduceMotion, reveal]);
  const revealStyle = useAnimatedStyle(() => ({ width: reveal.value }));

  const freeBy = totals.debtFreeDate ? formatMonthYear(totals.debtFreeDate) : null;

  return (
    <PressableScale
      onPress={onPress}
      style={[styles.hero, !hasCurve && styles.heroPlain]}
      accessibilityLabel={`Total outstanding ${money.spoken(totals.principalOutstanding)}${freeBy ? `. Debt-free by ${freeBy}` : ""}`}
      accessibilityHint="Opens the debt-free planner"
    >
      {hasCurve ? (
        <View style={StyleSheet.absoluteFill} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} pointerEvents="none">
          {width > 0 ? (
            <Animated.View style={[styles.reveal, revealStyle]}>
              <Svg width={width} height={HEIGHT}>
                <Defs>
                  <LinearGradient id="payoffFill" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={colors.curveFill} stopOpacity={0.32} />
                    <Stop offset="1" stopColor={colors.curveFill} stopOpacity={0} />
                  </LinearGradient>
                </Defs>
                <Path d={`${line}L${width} ${HEIGHT}L0 ${HEIGHT}Z`} fill="url(#payoffFill)" />
                <Path d={line} stroke={colors.curve} strokeWidth={2} strokeLinejoin="round" fill="none" />
                <Circle cx={5} cy={CURVE_TOP} r={5} fill={colors.heroText} />
              </Svg>
            </Animated.View>
          ) : null}
        </View>
      ) : null}

      <Text style={styles.label}>Total outstanding</Text>
      <AnimatedAmount
        value={totals.principalOutstanding}
        format={money.exact}
        style={styles.amount}
        accessibilityLabel={money.spoken(totals.principalOutstanding)}
      />

      {hasCurve && width > 0 ? (
        <View style={[styles.free, { top: labelTop }]} pointerEvents="none">
          <Text style={styles.freeLabel}>Debt-free</Text>
          <Text style={styles.freeDate} numberOfLines={1} adjustsFontSizeToFit>
            {freeBy}
          </Text>
        </View>
      ) : null}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  hero: {
    height: HEIGHT,
    // Bleeds past the page gutter so the curve reaches both edges.
    marginHorizontal: -space.lg,
    paddingHorizontal: space.xl,
  },
  heroPlain: {
    height: undefined,
    paddingBottom: space.xl,
  },
  reveal: {
    height: HEIGHT,
    overflow: "hidden",
  },
  label: {
    ...type.label,
    fontWeight: "400",
    color: colors.textSecondary,
  },
  amount: {
    ...type.display,
    fontSize: 42,
    lineHeight: 50,
    color: colors.heroText,
  },
  free: {
    position: "absolute",
    right: space.lg,
    width: LABEL_WIDTH,
    height: LABEL_HEIGHT,
    alignItems: "flex-end",
  },
  freeLabel: {
    ...type.caption,
    fontWeight: "400",
    color: colors.textSecondary,
  },
  freeDate: {
    ...type.body,
    fontSize: 16,
    lineHeight: 22,
    color: colors.heroText,
  },
});
