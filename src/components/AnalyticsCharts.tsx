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
import { getContrastTextColor } from '@/theme/colors';
import { useTheme } from '@/theme/ThemeContext';
import { ChartBucket, ChartType, WeekStartDay } from '@/types';
import { formatHoursDecimal } from '@/utils/date';

interface FocusChartProps {
  buckets: ChartBucket[];
  chartType?: ChartType;
  calendarMode?: 'week' | 'month';
  weekStartDay?: WeekStartDay;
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
  calendarMode,
  weekStartDay = 'monday',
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

  const parseLocalDateKey = (dateKey: string): Date | null => {
    const parts = dateKey.split('-').map((p) => Number(p));
    if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null;
    return new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0);
  };

  const renderHeatmap = () => {
    const gap = 6;
    const maxSec = Math.max(1800, ...buckets.map((b) => b.focusSeconds));
    const isMonthCalendar = calendarMode === 'month';
    const isWeekRow = calendarMode === 'week' || (!calendarMode && buckets.length === 7);

    const renderLegend = () => (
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
    );

    if (isWeekRow && buckets.length === 7) {
      return (
        <View style={[styles.heatmapWrap, { paddingHorizontal: sideMargin }]}>
          <View style={[styles.calendarRow, { gap }]}>
            {buckets.map((b) => {
              const intensity = b.focusSeconds / maxSec;
              const opacity =
                b.focusSeconds <= 0 ? 0.1 : Math.min(1, 0.28 + intensity * 0.72);
              return (
                <View key={b.dateKey} style={styles.weekCellCol}>
                  <View
                    style={[
                      styles.squareCell,
                      {
                        backgroundColor: b.focusSeconds > 0 ? accent : colors.textMuted,
                        opacity,
                      },
                    ]}
                  />
                  <Text
                    style={[styles.heatLabel, { color: colors.textSecondary }]}
                    numberOfLines={1}
                  >
                    {b.label}
                  </Text>
                </View>
              );
            })}
          </View>
          {renderLegend()}
        </View>
      );
    }

    if (isMonthCalendar) {
      const weekdayHeaders =
        weekStartDay === 'sunday'
          ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
          : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      const firstDate = parseLocalDateKey(buckets[0].dateKey);
      const jsDay = firstDate ? firstDate.getDay() : 0; // 0 = Sun .. 6 = Sat
      const weekStartOffset = weekStartDay === 'sunday' ? 0 : 1;
      const leadingBlanks = (jsDay - weekStartOffset + 7) % 7;

      const cells: Array<ChartBucket | null> = [
        ...Array.from({ length: leadingBlanks }, () => null),
        ...buckets,
      ];
      while (cells.length % 7 !== 0) {
        cells.push(null);
      }
      const rows = Math.ceil(cells.length / 7);
      const parseHexRgb = (hex: string): [number, number, number] => {
        const clean = hex.trim().replace('#', '');
        const full =
          clean.length === 3
            ? clean.split('').map((c) => c + c).join('')
            : clean.slice(0, 6);
        return [
          parseInt(full.slice(0, 2), 16) || 91,
          parseInt(full.slice(2, 4), 16) || 91,
          parseInt(full.slice(4, 6), 16) || 214,
        ];
      };
      const blendToHex = (fgHex: string, bgHex: string, alpha: number): string => {
        const [fr, fg, fb] = parseHexRgb(fgHex);
        const [br, bg, bb] = parseHexRgb(bgHex);
        const to2 = (n: number) =>
          Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
        return `#${to2(fr * alpha + br * (1 - alpha))}${to2(fg * alpha + bg * (1 - alpha))}${to2(fb * alpha + bb * (1 - alpha))}`;
      };

      return (
        <View style={[styles.heatmapWrap, { paddingHorizontal: sideMargin }]}>
          <View style={[styles.calendarRow, { gap }]}>
            {weekdayHeaders.map((wd) => (
              <View key={wd} style={styles.weekdayHeaderCell}>
                <Text
                  style={[styles.weekdayHeaderText, { color: colors.textMuted }]}
                  numberOfLines={1}
                >
                  {wd}
                </Text>
              </View>
            ))}
          </View>

          <View style={[styles.calendarGrid, { gap }]}>
            {Array.from({ length: rows }).map((_, rIdx) => (
              <View key={rIdx} style={[styles.calendarRow, { gap }]}>
                {cells.slice(rIdx * 7, rIdx * 7 + 7).map((b, cIdx) => {
                  if (!b) {
                    return <View key={`blank-${rIdx}-${cIdx}`} style={styles.calendarCellSpacer} />;
                  }
                  const parsed = parseLocalDateKey(b.dateKey);
                  const dayNum = parsed ? parsed.getDate() : rIdx * 7 + cIdx + 1 - leadingBlanks;
                  const intensity = b.focusSeconds / maxSec;
                  const fillOpacity =
                    b.focusSeconds <= 0 ? 0.08 : Math.min(1, 0.25 + intensity * 0.75);
                  const dayTextColor =
                    b.focusSeconds > 0
                      ? getContrastTextColor(blendToHex(accent, colors.cardSolid, fillOpacity))
                      : colors.textPrimary;

                  return (
                    <View key={b.dateKey} style={styles.calendarCellWrap}>
                      <View
                        style={[
                          styles.calendarCellBg,
                          {
                            backgroundColor: b.focusSeconds > 0 ? accent : colors.textMuted,
                            opacity: fillOpacity,
                          },
                        ]}
                      />
                      <Text
                        style={[
                          styles.calendarDateText,
                          {
                            color: dayTextColor,
                            opacity: b.focusSeconds > 0 ? 1 : 0.78,
                          },
                        ]}
                        maxFontSizeMultiplier={1.25}
                        numberOfLines={1}
                      >
                        {dayNum}
                      </Text>
                    </View>
                  );
                })}
              </View>
            ))}
          </View>

          {renderLegend()}
        </View>
      );
    }

    // Fallback (Year / Custom): 7 equal full-width columns
    const cols = Math.min(buckets.length, 7);
    const rows = Math.ceil(buckets.length / cols);
    const padded: Array<ChartBucket | null> = [...buckets];
    while (padded.length % cols !== 0) padded.push(null);

    return (
      <View style={[styles.heatmapWrap, { paddingHorizontal: sideMargin }]}>
        <View style={[styles.calendarGrid, { gap }]}>
          {Array.from({ length: rows }).map((_, rIdx) => (
            <View key={rIdx} style={[styles.calendarRow, { gap }]}>
              {padded.slice(rIdx * cols, rIdx * cols + cols).map((b, cIdx) => {
                if (!b) {
                  return <View key={`pad-${rIdx}-${cIdx}`} style={styles.calendarCellSpacer} />;
                }
                const intensity = b.focusSeconds / maxSec;
                const opacity =
                  b.focusSeconds <= 0 ? 0.08 : Math.min(1, 0.25 + intensity * 0.75);
                return (
                  <View key={b.dateKey} style={styles.weekCellCol}>
                    <View
                      style={[
                        styles.squareCell,
                        {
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

        {renderLegend()}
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
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    overflow: 'hidden',
  },
  heatmapWrap: {
    width: '100%',
    alignItems: 'stretch',
    paddingVertical: 6,
    gap: 10,
  },
  calendarGrid: {
    width: '100%',
  },
  calendarRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  weekCellCol: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    gap: 6,
  },
  squareCell: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 10,
  },
  weekdayHeaderCell: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    paddingBottom: 2,
  },
  weekdayHeaderText: {
    fontSize: 10,
    fontFamily: 'Inter_600SemiBold',
  },
  calendarCellSpacer: {
    flex: 1,
    minWidth: 0,
    aspectRatio: 1,
  },
  calendarCellWrap: {
    flex: 1,
    minWidth: 0,
    aspectRatio: 1,
    borderRadius: 9,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  calendarCellBg: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
  },
  calendarDateText: {
    fontSize: 11,
    fontFamily: 'Inter_600SemiBold',
    fontVariant: ['tabular-nums'],
  },
  heatLabel: {
    fontSize: 10,
    fontFamily: 'Inter_500Medium',
    textAlign: 'center',
  },
  heatLegend: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 2,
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
