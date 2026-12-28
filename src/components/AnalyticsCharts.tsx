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

/**
 * Filter x-axis label positions so adjacent labels never collide (e.g., 30 and 31).
 */
function buildNonCollidingLabels(
  items: Array<{ x: number; label: string }>
): Array<{ x: number; label: string }> {
  const minGap = 24;
  const kept: Array<{ x: number; label: string }> = [];
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (!item.label) continue;
    const isLast = i === items.length - 1;
    if (kept.length === 0) {
      kept.push(item);
      continue;
    }
    const prev = kept[kept.length - 1];
    if (item.x - prev.x < minGap) {
      if (isLast && kept.length >= 2) {
        // Keep the very last edge label (e.g. 31) and drop the colliding previous one (e.g. 30)
        kept[kept.length - 1] = item;
      }
      continue;
    }
    kept.push(item);
  }
  return kept;
}

export function FocusBarChart({
  buckets,
  chartType = 'bar',
  height = 172,
  width = 320,
}: FocusChartProps) {
  const { colors } = useTheme();
  const reduceMotion = useReduceMotion();
  const morphOpacity = useRef(new Animated.Value(0)).current;
  const morphScale = useRef(new Animated.Value(0.96)).current;

  useEffect(() => {
    if (reduceMotion) {
      morphOpacity.setValue(1);
      morphScale.setValue(1);
      return;
    }
    morphOpacity.setValue(0);
    morphScale.setValue(0.96);
    Animated.parallel([
      Animated.timing(morphOpacity, {
        toValue: 1,
        duration: 240,
        useNativeDriver: true,
      }),
      Animated.spring(morphScale, {
        toValue: 1,
        tension: 250,
        friction: 22,
        useNativeDriver: true,
      }),
    ]).start();
  }, [chartType, buckets.length, morphOpacity, morphScale, reduceMotion]);

  if (buckets.length === 0) {
    return null;
  }

  const accent = colors.accentOnBg;
  const rawMax = Math.max(1800, ...buckets.map((b) => b.focusSeconds));
  const maxSeconds = getNiceMaxSeconds(rawMax);

  // Equal left and right chart margins; y-axis labels sit cleanly above left gridline edge
  const sideMargin = 16;
  const topPadding = 22;
  const bottomPadding = 26;
  const chartWidth = Math.max(120, width - sideMargin * 2);
  const chartHeight = Math.max(64, height - topPadding - bottomPadding);
  const slotWidth = chartWidth / buckets.length;
  const barWidth = Math.max(3, Math.min(24, slotWidth * 0.56));
  const gridLines = [0, 0.5, 1];

  const renderGridLines = () =>
    gridLines.map((ratio) => {
      const y = topPadding + chartHeight * (1 - ratio);
      const valLabel = ratio === 0 ? '0m' : formatHoursDecimal(maxSeconds * ratio);
      return (
        <React.Fragment key={ratio}>
          <Line
            x1={sideMargin}
            y1={y}
            x2={width - sideMargin}
            y2={y}
            stroke={colors.border}
            strokeWidth={1}
            strokeDasharray={ratio === 0 ? undefined : '3 3'}
          />
          {ratio > 0 ? (
            <SvgText
              x={sideMargin}
              y={y - 5}
              fontSize={9.5}
              fill={colors.textMuted}
              textAnchor="start"
            >
              {valLabel}
            </SvgText>
          ) : null}
        </React.Fragment>
      );
    });

  const renderBarChart = () => {
    const labelCandidates = buckets.map((bucket, idx) => {
      const x = sideMargin + idx * slotWidth + slotWidth / 2;
      return { x, label: bucket.label };
    });
    const safeLabels = buildNonCollidingLabels(labelCandidates);

    return (
      <Svg width={width} height={height}>
        {renderGridLines()}
        {buckets.map((bucket, idx) => {
          const barHeight =
            bucket.focusSeconds > 0
              ? Math.max(4, (bucket.focusSeconds / maxSeconds) * chartHeight)
              : 0;
          const x = sideMargin + idx * slotWidth + (slotWidth - barWidth) / 2;
          const y = topPadding + chartHeight - barHeight;
          return barHeight > 0 ? (
            <Rect
              key={bucket.dateKey}
              x={x}
              y={y}
              width={barWidth}
              height={barHeight}
              rx={Math.min(5, barWidth / 2)}
              fill={accent}
              opacity={0.94}
            />
          ) : null;
        })}
        {safeLabels.map((lbl, idx) => (
          <SvgText
            key={`${lbl.label}-${idx}`}
            x={lbl.x}
            y={height - 6}
            fontSize={10}
            fill={colors.textSecondary}
            textAnchor="middle"
          >
            {lbl.label}
          </SvgText>
        ))}
      </Svg>
    );
  };

  const renderLineChart = () => {
    const pts = buckets.map((b, idx) => {
      const x =
        buckets.length === 1
          ? sideMargin + chartWidth / 2
          : sideMargin + (idx / (buckets.length - 1)) * chartWidth;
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

    const safeLabels = buildNonCollidingLabels(
      pts.map((pt) => ({ x: pt.x, label: pt.b.label }))
    );

    return (
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id="lineAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={accent} stopOpacity="0.28" />
            <Stop offset="1" stopColor={accent} stopOpacity="0.0" />
          </LinearGradient>
        </Defs>
        {renderGridLines()}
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
        {buckets.length <= 16
          ? pts.map((pt) => (
              <Circle
                key={pt.b.dateKey}
                cx={pt.x}
                cy={pt.y}
                r={pt.b.focusSeconds > 0 ? 4 : 2.5}
                fill={pt.b.focusSeconds > 0 ? accent : colors.border}
              />
            ))
          : null}
        {safeLabels.map((lbl, idx) => (
          <SvgText
            key={`${lbl.label}-${idx}`}
            x={lbl.x}
            y={height - 6}
            fontSize={10}
            fill={colors.textSecondary}
            textAnchor="middle"
          >
            {lbl.label}
          </SvgText>
        ))}
      </Svg>
    );
  };

  const renderHeatmap = () => {
    const cols = Math.min(buckets.length, 7);
    const rows = Math.ceil(buckets.length / cols);
    const gap = 6;
    const availW = Math.max(120, width - sideMargin * 2);
    const cellSize = Math.min(34, Math.floor((availW - gap * (cols - 1)) / cols));
    const maxSec = Math.max(1800, ...buckets.map((b) => b.focusSeconds));

    return (
      <View style={[styles.heatmapWrap, { paddingHorizontal: sideMargin }]}>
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
          opacity: morphOpacity,
          transform: [{ scale: morphScale }],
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
    paddingVertical: 4,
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
