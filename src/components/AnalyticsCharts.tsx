import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient,
  Path,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import { useTheme } from '@/theme/ThemeContext';
import { ChartBucket, ChartType } from '@/types';
import { formatHoursDecimal } from '@/utils/date';

interface FocusChartProps {
  buckets: ChartBucket[];
  chartType?: ChartType;
  height?: number;
  width?: number;
}

function getNiceMaxSeconds(rawMax: number): number {
  const steps = [1800, 3600, 7200, 10800, 14400, 21600, 28800, 36000];
  for (const s of steps) {
    if (rawMax <= s) return s;
  }
  return Math.ceil(rawMax / 7200) * 7200;
}

export function FocusBarChart({
  buckets,
  chartType = 'bar',
  height = 166,
  width = 320,
}: FocusChartProps) {
  const { colors } = useTheme();
  const reduceMotion = useReduceMotion();
  const enterOpacity = useRef(new Animated.Value(0)).current;
  const enterTranslate = useRef(new Animated.Value(8)).current;

  useEffect(() => {
    if (reduceMotion) {
      enterOpacity.setValue(1);
      enterTranslate.setValue(0);
      return;
    }
    enterOpacity.setValue(0);
    enterTranslate.setValue(8);
    Animated.parallel([
      Animated.timing(enterOpacity, {
        toValue: 1,
        duration: 240,
        useNativeDriver: true,
      }),
      Animated.timing(enterTranslate, {
        toValue: 0,
        duration: 240,
        useNativeDriver: true,
      }),
    ]).start();
  }, [chartType, buckets.length, enterOpacity, enterTranslate, reduceMotion]);

  if (buckets.length === 0) {
    return null;
  }

  const accent = colors.accentOnBg;
  const rawMax = Math.max(1800, ...buckets.map((b) => b.focusSeconds));
  const maxSeconds = getNiceMaxSeconds(rawMax);
  const topPadding = 16;
  const bottomPadding = 26;
  const leftPadding = 44;
  const rightPadding = 10;
  const chartWidth = Math.max(100, width - leftPadding - rightPadding);
  const chartHeight = Math.max(60, height - topPadding - bottomPadding);
  const slotWidth = chartWidth / buckets.length;
  const barWidth = Math.max(3, Math.min(24, slotWidth * 0.56));
  const gridLines = [0, 0.5, 1];

  const renderBarChart = () => (
    <Svg width={width} height={height}>
      {gridLines.map((ratio) => {
        const y = topPadding + chartHeight * (1 - ratio);
        const valLabel = ratio === 0 ? '0m' : formatHoursDecimal(maxSeconds * ratio);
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
            ? Math.max(4, (bucket.focusSeconds / maxSeconds) * chartHeight)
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
                rx={Math.min(5, barWidth / 2)}
                fill={accent}
                opacity={0.94}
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
  );

  const renderLineChart = () => {
    const pts = buckets.map((b, idx) => {
      const x =
        buckets.length === 1
          ? leftPadding + chartWidth / 2
          : leftPadding + (idx / (buckets.length - 1)) * chartWidth;
      const y = topPadding + chartHeight * (1 - b.focusSeconds / maxSeconds);
      return { x, y, b };
    });

    const lineD = pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');
    const baseY = topPadding + chartHeight;
    const areaD =
      pts.length > 0
        ? `${lineD} L ${pts[pts.length - 1].x.toFixed(1)} ${baseY.toFixed(1)} L ${pts[0].x.toFixed(1)} ${baseY.toFixed(1)} Z`
        : '';

    return (
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id="lineAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={accent} stopOpacity="0.28" />
            <Stop offset="1" stopColor={accent} stopOpacity="0.0" />
          </LinearGradient>
        </Defs>
        {gridLines.map((ratio) => {
          const y = topPadding + chartHeight * (1 - ratio);
          const valLabel = ratio === 0 ? '0m' : formatHoursDecimal(maxSeconds * ratio);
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
        {areaD ? <Path d={areaD} fill="url(#lineAreaGrad)" /> : null}
        {lineD ? (
          <Path
            d={lineD}
            stroke={accent}
            strokeWidth={2.5}
            fill="none"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ) : null}
        {pts.map((pt) => (
          <React.Fragment key={pt.b.dateKey}>
            {buckets.length <= 16 ? (
              <Circle
                cx={pt.x}
                cy={pt.y}
                r={pt.b.focusSeconds > 0 ? 4 : 2.5}
                fill={pt.b.focusSeconds > 0 ? accent : colors.border}
              />
            ) : null}
            {pt.b.label ? (
              <SvgText
                x={pt.x}
                y={height - 6}
                fontSize={10}
                fill={colors.textSecondary}
                textAnchor="middle"
              >
                {pt.b.label}
              </SvgText>
            ) : null}
          </React.Fragment>
        ))}
      </Svg>
    );
  };

  const renderHeatmap = () => {
    const cols = Math.min(buckets.length, 7);
    const rows = Math.ceil(buckets.length / cols);
    const gap = 6;
    const availW = Math.max(120, width - 24);
    const cellSize = Math.min(34, Math.floor((availW - gap * (cols - 1)) / cols));
    const maxSec = Math.max(1800, ...buckets.map((b) => b.focusSeconds));

    return (
      <View style={styles.heatmapWrap}>
        <View style={[styles.heatmapGrid, { gap }]}>
          {Array.from({ length: rows }).map((_, rIdx) => (
            <View key={rIdx} style={[styles.heatmapRow, { gap }]}>
              {buckets.slice(rIdx * cols, rIdx * cols + cols).map((b) => {
                const intensity = b.focusSeconds / maxSec;
                const opacity =
                  b.focusSeconds <= 0
                    ? 0.08
                    : Math.min(1, 0.25 + intensity * 0.75);
                return (
                  <View key={b.dateKey} style={styles.heatCellCol}>
                    <View
                      style={[
                        styles.heatCell,
                        {
                          width: cellSize,
                          height: cellSize,
                          borderRadius: Math.min(9, Math.round(cellSize * 0.28)),
                          backgroundColor: b.focusSeconds > 0 ? accent : colors.textMuted,
                          opacity,
                        },
                      ]}
                    />
                    {b.label && buckets.length <= 14 ? (
                      <Text
                        style={[styles.heatLabel, { color: colors.textMuted }]}
                        numberOfLines={1}
                      >
                        {b.label}
                      </Text>
                    ) : null}
                  </View>
                );
              })}
            </View>
          ))}
        </View>

        <View style={styles.heatLegend}>
          <Text style={[styles.legendText, { color: colors.textMuted }]}>Less</Text>
          {[0.12, 0.35, 0.6, 0.85, 1].map((op, i) => (
            <View
              key={i}
              style={[
                styles.legendDot,
                {
                  backgroundColor: i === 0 ? colors.textMuted : accent,
                  opacity: op,
                },
              ]}
            />
          ))}
          <Text style={[styles.legendText, { color: colors.textMuted }]}>More</Text>
        </View>
      </View>
    );
  };

  return (
    <Animated.View
      style={[
        styles.chartContainer,
        {
          opacity: enterOpacity,
          transform: [{ translateY: enterTranslate }],
        },
      ]}
    >
      {chartType === 'line'
        ? renderLineChart()
        : chartType === 'heatmap'
        ? renderHeatmap()
        : renderBarChart()}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  chartContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
  },
  heatmapWrap: {
    width: '100%',
    alignItems: 'center',
    paddingVertical: 8,
    gap: 14,
  },
  heatmapGrid: {
    alignItems: 'center',
  },
  heatmapRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  heatCellCol: {
    alignItems: 'center',
    gap: 4,
  },
  heatCell: {},
  heatLabel: {
    fontSize: 9,
    fontFamily: 'Inter_500Medium',
  },
  heatLegend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 3,
  },
  legendText: {
    fontSize: 10,
    fontFamily: 'Inter_500Medium',
  },
});
