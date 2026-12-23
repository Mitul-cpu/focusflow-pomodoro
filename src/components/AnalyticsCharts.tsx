import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Line, Rect, Text as SvgText } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';
import { ChartBucket } from '@/types';
import { formatHoursDecimal } from '@/utils/date';

interface FocusBarChartProps {
  buckets: ChartBucket[];
  height?: number;
  width?: number;
}

function getNiceMaxSeconds(rawMax: number): number {
  const steps = [
    1800, // 30m
    3600, // 1h
    7200, // 2h
    10800, // 3h
    14400, // 4h
    21600, // 6h
    28800, // 8h
    36000, // 10h
  ];
  for (const s of steps) {
    if (rawMax <= s) return s;
  }
  return Math.ceil(rawMax / 7200) * 7200;
}

export function FocusBarChart({
  buckets,
  height = 160,
  width = 320,
}: FocusBarChartProps) {
  const { colors } = useTheme();

  if (buckets.length === 0) {
    return null;
  }

  const rawMax = Math.max(1800, ...buckets.map((b) => b.focusSeconds));
  const maxSeconds = getNiceMaxSeconds(rawMax);
  const topPadding = 16;
  const bottomPadding = 26;
  const leftPadding = 44;
  const rightPadding = 8;
  const chartWidth = Math.max(100, width - leftPadding - rightPadding);
  const chartHeight = Math.max(60, height - topPadding - bottomPadding);

  const slotWidth = chartWidth / buckets.length;
  const barWidth = Math.max(3, Math.min(24, slotWidth * 0.56));

  const gridLines = [0, 0.5, 1];

  return (
    <View style={styles.chartContainer}>
      <Svg width={width} height={height}>
        {gridLines.map((ratio) => {
          const y = topPadding + chartHeight * (1 - ratio);
          const valLabel =
            ratio === 0 ? '0m' : formatHoursDecimal(maxSeconds * ratio);
          return (
            <React.Fragment key={ratio}>
              <Line
                x1={leftPadding}
                y1={y}
                x2={width - rightPadding}
                y2={y}
                stroke={colors.border}
                strokeWidth={1}
                strokeDasharray={ratio === 0 ? undefined : '3 3'}
              />
              <SvgText
                x={leftPadding - 6}
                y={y + 3}
                fontSize={10}
                fill={colors.textMuted}
                textAnchor="end"
              >
                {valLabel}
              </SvgText>
            </React.Fragment>
          );
        })}

        {buckets.map((bucket, idx) => {
          const barHeight =
            bucket.focusSeconds > 0
              ? Math.max(3, (bucket.focusSeconds / maxSeconds) * chartHeight)
              : 0;
          const x = leftPadding + idx * slotWidth + (slotWidth - barWidth) / 2;
          const y = topPadding + chartHeight - barHeight;

          return (
            <React.Fragment key={bucket.dateKey}>
              {barHeight > 0 ? (
                <Rect
                  x={x}
                  y={y}
                  width={barWidth}
                  height={barHeight}
                  rx={Math.min(4, barWidth / 2)}
                  fill={colors.accent}
                  opacity={0.92}
                />
              ) : null}
              {bucket.label ? (
                <SvgText
                  x={x + barWidth / 2}
                  y={height - 6}
                  fontSize={10}
                  fill={colors.textSecondary}
                  textAnchor="middle"
                >
                  {bucket.label}
                </SvgText>
              ) : null}
            </React.Fragment>
          );
        })}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  chartContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
});
