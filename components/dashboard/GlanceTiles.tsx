import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors, radius, space, type } from "../../constants/dashboardTheme";
import { Card } from "./primitives";
import { useMoney } from "./privacy";

interface GlanceTilesProps {
  budgetLeft: number;
  emisPerMonth: number;
  onOpenSpends: () => void;
  onOpenEmis: () => void;
}

/** Two small glass tiles under the dues: money left this month and the monthly EMI load. */
export default function GlanceTiles({ budgetLeft, emisPerMonth, onOpenSpends, onOpenEmis }: GlanceTilesProps) {
  const money = useMoney();
  const over = budgetLeft < 0;
  const tiles = [
    { label: over ? "Over budget" : "Left to spend", value: Math.abs(budgetLeft), color: over ? colors.danger : colors.text, onPress: onOpenSpends },
    { label: "EMIs a month", value: emisPerMonth, color: colors.text, onPress: onOpenEmis },
  ];
  return (
    <View style={styles.row}>
      {tiles.map((t) => (
        <Card key={t.label} style={styles.tile} onPress={t.onPress} accessibilityLabel={`${t.label}: ${money.spoken(t.value)}`}>
          <Text style={styles.label}>{t.label}</Text>
          <Text style={[styles.value, { color: t.color }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
            {money.exact(t.value)}
          </Text>
        </Card>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: space.sm + 2,
    marginTop: space.sm + 2,
  },
  tile: {
    flex: 1,
    borderRadius: radius.lg,
    paddingVertical: space.md + 2,
  },
  label: {
    ...type.label,
    fontWeight: "400",
    color: colors.textSecondary,
  },
  value: {
    ...type.amount,
    fontSize: 18,
    lineHeight: 25,
    fontWeight: "500",
  },
});
