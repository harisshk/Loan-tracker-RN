import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import { StyleSheet } from "react-native";
import { colors } from "../../constants/dashboardTheme";

/** Soft graphite light behind the glass panels, brightest at the top right. */
export default function Backdrop() {
  return (
    <LinearGradient
      colors={colors.pageGradient}
      locations={[0, 0.45, 1]}
      start={{ x: 0.95, y: 0 }}
      end={{ x: 0.35, y: 1 }}
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
    />
  );
}
