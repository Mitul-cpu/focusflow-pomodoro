import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  LayoutChangeEvent,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { ChevronDown, Plus, X } from 'lucide-react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useApp } from '@/context/AppContext';
import { DEFAULT_SAVED_COLORS, getContrastTextColor } from '@/theme/colors';
import { useTheme } from '@/theme/ThemeContext';
import {
  clamp,
  hslaToHsva,
  HSVA,
  hsvaToHex,
  hsvaToHsla,
  hsvaToRgba,
  parseHexToHsva,
  rgbaToHsva,
} from '@/utils/colorMath';

type ColorFormat = 'RGB' | 'HEX' | 'HSL' | 'HSB';
const FORMATS: ColorFormat[] = ['RGB', 'HEX', 'HSL', 'HSB'];
const DEFAULT_COLOR = '#5B5BD6';

export interface ColorPickerProps {
  visible?: boolean;
  initialColor?: string;
  onChange: (hexColor: string) => void;
  onClose: () => void;
}

export function ColorPicker({
  visible = true,
  initialColor = DEFAULT_COLOR,
  onChange,
  onClose,
}: ColorPickerProps) {
  const { colors: themeColors, resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  const { savedColors, addSavedColor, removeSavedColor } = useApp();
  const { width: screenW } = useWindowDimensions();

  const ui = useMemo(
    () =>
      isDark
        ? {
            card: '#141416',
            headerText: '#F5F5F7',
            subText: 'rgba(245,245,247,0.62)',
            icon: '#B0B2B8',
            dropdownBg: '#222226',
            inputBorder: '#2E2E34',
            divider: '#2E2E34',
            scrim: 'rgba(0,0,0,0.62)',
            menuBg: '#1C1C20',
          }
        : {
            card: '#FCFCFC',
            headerText: '#1C1D21',
            subText: '#5F6066',
            icon: '#5F6066',
            dropdownBg: '#EFF0F2',
            inputBorder: '#DCDDE1',
            divider: '#DCDDE1',
            scrim: 'rgba(0,0,0,0.28)',
            menuBg: '#FFFFFF',
          },
    [isDark]
  );

  // One source of truth: HSV (always 100% opaque, a = 1)
  const [hsva, setHsva] = useState<HSVA>(() => {
    const parsed = parseHexToHsva(initialColor || DEFAULT_COLOR, 240);
    return parsed ? { ...parsed, a: 1 } : { h: 240, s: 0.57, v: 0.84, a: 1 };
  });
  const hsvaRef = useRef(hsva);
  hsvaRef.current = hsva;

  const [format, setFormat] = useState<ColorFormat>('RGB');
  const [formatMenuOpen, setFormatMenuOpen] = useState(false);

  // Editable text fields (synced from HSV when not actively typing)
  const [hexText, setHexText] = useState('');
  const [f1, setF1] = useState('');
  const [f2, setF2] = useState('');
  const [f3, setF3] = useState('');
  const isTypingRef = useRef(false);

  // Full content width measured dynamically for color area & hue slider alignment
  const [contentWidth, setContentWidth] = useState(320);
  const contentWidthRef = useRef(320);
  contentWidthRef.current = contentWidth;

  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Re-initialize draft color when opened; closing without Apply keeps old color
  useEffect(() => {
    if (visible) {
      const parsed = parseHexToHsva(initialColor || DEFAULT_COLOR, 240);
      const next = parsed ? { ...parsed, a: 1 } : { h: 240, s: 0.57, v: 0.84, a: 1 };
      hsvaRef.current = next;
      isTypingRef.current = false;
      setHsva(next);
      setFormatMenuOpen(false);
    }
  }, [visible, initialColor]);

  // Sync text inputs whenever HSV or format changes (unless user is mid-typing)
  useEffect(() => {
    if (isTypingRef.current) return;
    const rgba = hsvaToRgba(hsva);
    const hsla = hsvaToHsla(hsva);
    setHexText(hsvaToHex(hsva, false).replace('#', ''));
    if (format === 'RGB') {
      setF1(String(rgba.r));
      setF2(String(rgba.g));
      setF3(String(rgba.b));
    } else if (format === 'HSL') {
      setF1(String(hsla.h));
      setF2(String(hsla.s));
      setF3(String(hsla.l));
    } else if (format === 'HSB') {
      setF1(String(Math.round(hsva.h)));
      setF2(String(Math.round(hsva.s * 100)));
      setF3(String(Math.round(hsva.v * 100)));
    }
  }, [hsva, format]);

  const updateDraftHsv = useCallback((next: HSVA) => {
    const clamped: HSVA = {
      h: ((next.h % 360) + 360) % 360,
      s: clamp(next.s, 0, 1),
      v: clamp(next.v, 0, 1),
      a: 1,
    };
    hsvaRef.current = clamped;
    setHsva(clamped);
  }, []);

  // --- 2D Saturation / Brightness Area PanResponder ---
  const areaStartRef = useRef({ x: 0, y: 0 });
  const areaPan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (evt) => {
        isTypingRef.current = false;
        const { locationX, locationY } = evt.nativeEvent;
        areaStartRef.current = { x: locationX, y: locationY };
        const w = Math.max(1, contentWidthRef.current);
        const h = 228;
        updateDraftHsv({
          ...hsvaRef.current,
          s: clamp(locationX / w, 0, 1),
          v: clamp(1 - locationY / h, 0, 1),
          a: 1,
        });
      },
      onPanResponderMove: (_, gesture) => {
        const w = Math.max(1, contentWidthRef.current);
        const h = 228;
        const x = areaStartRef.current.x + gesture.dx;
        const y = areaStartRef.current.y + gesture.dy;
        updateDraftHsv({
          ...hsvaRef.current,
          s: clamp(x / w, 0, 1),
          v: clamp(1 - y / h, 0, 1),
          a: 1,
        });
      },
    })
  ).current;

  // --- Full-Width Hue Slider PanResponder ---
  const hueStartRef = useRef(0);
  const huePan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (evt) => {
        isTypingRef.current = false;
        const x = evt.nativeEvent.locationX;
        hueStartRef.current = x;
        const w = Math.max(1, contentWidthRef.current);
        updateDraftHsv({ ...hsvaRef.current, h: clamp(x / w, 0, 1) * 360, a: 1 });
      },
      onPanResponderMove: (_, gesture) => {
        const w = Math.max(1, contentWidthRef.current);
        const x = hueStartRef.current + gesture.dx;
        updateDraftHsv({ ...hsvaRef.current, h: clamp(x / w, 0, 1) * 360, a: 1 });
      },
    })
  ).current;

  // --- Input handlers with validation ---
  const handleChannelEdit = (idx: 1 | 2 | 3, val: string) => {
    isTypingRef.current = true;
    const digits = val.replace(/[^0-9]/g, '');
    if (idx === 1) setF1(digits);
    if (idx === 2) setF2(digits);
    if (idx === 3) setF3(digits);

    const n1 = parseInt(idx === 1 ? digits : f1, 10);
    const n2 = parseInt(idx === 2 ? digits : f2, 10);
    const n3 = parseInt(idx === 3 ? digits : f3, 10);
    if (Number.isNaN(n1) || Number.isNaN(n2) || Number.isNaN(n3)) return;

    if (format === 'RGB') {
      if (n1 <= 255 && n2 <= 255 && n3 <= 255) {
        updateDraftHsv(rgbaToHsva({ r: n1, g: n2, b: n3, a: 1 }, hsvaRef.current.h));
      }
    } else if (format === 'HSL') {
      if (n1 <= 360 && n2 <= 100 && n3 <= 100) {
        updateDraftHsv(hslaToHsva({ h: n1, s: n2, l: n3, a: 1 }));
      }
    } else if (format === 'HSB') {
      if (n1 <= 360 && n2 <= 100 && n3 <= 100) {
        updateDraftHsv({ h: n1, s: n2 / 100, v: n3 / 100, a: 1 });
      }
    }
  };

  const handleHexEdit = (val: string) => {
    isTypingRef.current = true;
    const cleaned = val.replace(/[^0-9a-fA-F]/g, '').slice(0, 6).toUpperCase();
    setHexText(cleaned);
    if (cleaned.length === 3 || cleaned.length === 6) {
      const parsed = parseHexToHsva(cleaned, hsvaRef.current.h);
      if (parsed) {
        updateDraftHsv({ ...parsed, a: 1 });
      }
    }
  };

  const handleInputBlur = () => {
    isTypingRef.current = false;
    const rgba = hsvaToRgba(hsvaRef.current);
    const hsla = hsvaToHsla(hsvaRef.current);
    setHexText(hsvaToHex(hsvaRef.current, false).replace('#', ''));
    if (format === 'RGB') {
      setF1(String(rgba.r));
      setF2(String(rgba.g));
      setF3(String(rgba.b));
    } else if (format === 'HSL') {
      setF1(String(hsla.h));
      setF2(String(hsla.s));
      setF3(String(hsla.l));
    } else if (format === 'HSB') {
      setF1(String(Math.round(hsvaRef.current.h)));
      setF2(String(Math.round(hsvaRef.current.s * 100)));
      setF3(String(Math.round(hsvaRef.current.v * 100)));
    }
  };

  const handleApply = () => {
    const finalHex = hsvaToHex(hsvaRef.current, false);
    onChangeRef.current(finalHex);
    onCloseRef.current();
  };

  const pureHueHex = useMemo(
    () => hsvaToHex({ h: hsva.h, s: 1, v: 1, a: 1 }, false),
    [hsva.h]
  );
  const currentHex = useMemo(() => hsvaToHex(hsva, false), [hsva]);
  const previewTextColor = useMemo(() => getContrastTextColor(currentHex), [currentHex]);

  const thumbX = hsva.s * contentWidth;
  const thumbY = (1 - hsva.v) * 228;
  const hueX = (hsva.h / 360) * contentWidth;

  const displaySwatches = savedColors.length > 0 ? savedColors : DEFAULT_SAVED_COLORS;

  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={[styles.overlay, { backgroundColor: ui.scrim }]}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => {
            if (formatMenuOpen) {
              setFormatMenuOpen(false);
            } else {
              onClose();
            }
          }}
        />

        <View
          style={[
            styles.card,
            {
              backgroundColor: ui.card,
              maxWidth: Math.min(360, screenW - 24),
            },
          ]}
        >
          {/* 1. Header */}
          <View style={styles.header}>
            <Text style={[styles.headerTitle, { color: ui.headerText }]}>
              Color Picker
            </Text>
            <Pressable
              onPress={onClose}
              accessibilityLabel="Close color picker"
              style={styles.closeBtn}
            >
              <X size={20} strokeWidth={1.6} color={ui.subText} />
            </Pressable>
          </View>

          {/* 2. True HSV 2D Color Area (measured width aligned with Hue slider) */}
          <View
            style={styles.colorAreaWrap}
            onLayout={(e: LayoutChangeEvent) =>
              setContentWidth(e.nativeEvent.layout.width)
            }
          >
            <View
              {...areaPan.panHandlers}
              accessibilityLabel="Saturation and brightness area"
              style={[
                styles.colorArea,
                Platform.OS === 'web' ? ({ touchAction: 'none' } as never) : null,
              ]}
            >
              <Svg width="100%" height={228} style={StyleSheet.absoluteFill}>
                <Defs>
                  <LinearGradient id="cpSat" x1="0" y1="0" x2="1" y2="0">
                    <Stop offset="0" stopColor="#FFFFFF" stopOpacity="1" />
                    <Stop offset="1" stopColor={pureHueHex} stopOpacity="1" />
                  </LinearGradient>
                  <LinearGradient id="cpVal" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor="#000000" stopOpacity="0" />
                    <Stop offset="1" stopColor="#000000" stopOpacity="1" />
                  </LinearGradient>
                </Defs>
                <Rect x="0" y="0" width="100%" height={228} fill="url(#cpSat)" />
                <Rect x="0" y="0" width="100%" height={228} fill="url(#cpVal)" />
              </Svg>
            </View>

            <View
              pointerEvents="none"
              style={[
                styles.areaThumb,
                {
                  backgroundColor: currentHex,
                  left: clamp(thumbX - 13, -13, contentWidth - 13),
                  top: clamp(thumbY - 13, -13, 228 - 13),
                },
              ]}
            />
          </View>

          {/* 3. Full-Width Hue Slider (aligned with Color Area) */}
          <View
            {...huePan.panHandlers}
            hitSlop={{ top: 9, bottom: 9 }}
            accessibilityLabel="Hue slider"
            style={[
              styles.hueSliderTouch,
              Platform.OS === 'web' ? ({ touchAction: 'none' } as never) : null,
            ]}
          >
            <View style={styles.sliderTrack}>
              <Svg width="100%" height={12} style={StyleSheet.absoluteFill}>
                <Defs>
                  <LinearGradient id="cpHue" x1="0" y1="0" x2="1" y2="0">
                    <Stop offset="0" stopColor="#FF0000" />
                    <Stop offset="0.167" stopColor="#FFFF00" />
                    <Stop offset="0.333" stopColor="#00FF00" />
                    <Stop offset="0.5" stopColor="#00FFFF" />
                    <Stop offset="0.667" stopColor="#0000FF" />
                    <Stop offset="0.833" stopColor="#FF00FF" />
                    <Stop offset="1" stopColor="#FF0000" />
                  </LinearGradient>
                </Defs>
                <Rect x="0" y="0" width="100%" height={12} rx={6} fill="url(#cpHue)" />
              </Svg>
            </View>
            <View
              pointerEvents="none"
              style={[
                styles.sliderThumb,
                { left: clamp(hueX - 11, 0, Math.max(0, contentWidth - 22)) },
              ]}
            >
              <View style={[styles.sliderThumbDot, { backgroundColor: pureHueHex }]} />
            </View>
          </View>

          {/* 4. Format Dropdown & Segmented Input Row (no opacity / % field) */}
          <View style={styles.inputRow}>
            <View style={styles.dropdownWrap}>
              <Pressable
                onPress={() => setFormatMenuOpen((o) => !o)}
                accessibilityLabel={`Color format ${format}`}
                style={[styles.formatBtn, { backgroundColor: ui.dropdownBg }]}
              >
                <Text style={[styles.formatText, { color: ui.headerText }]}>
                  {format}
                </Text>
                <ChevronDown size={14} color={ui.icon} />
              </Pressable>

              {formatMenuOpen ? (
                <View
                  style={[
                    styles.formatMenu,
                    {
                      backgroundColor: ui.menuBg,
                      borderColor: ui.inputBorder,
                    },
                  ]}
                >
                  {FORMATS.map((fmt) => (
                    <Pressable
                      key={fmt}
                      onPress={() => {
                        isTypingRef.current = false;
                        setFormat(fmt);
                        setFormatMenuOpen(false);
                      }}
                      style={styles.formatMenuItem}
                    >
                      <Text
                        style={[
                          styles.formatMenuLabel,
                          {
                            color:
                              fmt === format ? themeColors.accent : ui.headerText,
                            fontFamily:
                              fmt === format
                                ? 'Inter_600SemiBold'
                                : 'Inter_500Medium',
                          },
                        ]}
                      >
                        {fmt}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}
            </View>

            <View
              style={[
                styles.segmentedInputs,
                { borderColor: ui.inputBorder },
              ]}
            >
              {format === 'HEX' ? (
                <View style={styles.hexCell}>
                  <Text style={[styles.prefixSymbol, { color: ui.subText }]}>#</Text>
                  <TextInput
                    value={hexText}
                    onChangeText={handleHexEdit}
                    onBlur={handleInputBlur}
                    maxLength={6}
                    autoCapitalize="characters"
                    autoCorrect={false}
                    accessibilityLabel="Hex color value"
                    style={[styles.cellInput, { color: ui.headerText }]}
                  />
                </View>
              ) : (
                <>
                  <TextInput
                    value={f1}
                    onChangeText={(t) => handleChannelEdit(1, t)}
                    onBlur={handleInputBlur}
                    keyboardType="number-pad"
                    maxLength={3}
                    accessibilityLabel={format === 'RGB' ? 'Red' : 'Hue'}
                    style={[styles.numCell, { color: ui.headerText }]}
                  />
                  <View style={[styles.inputDivider, { backgroundColor: ui.divider }]} />
                  <TextInput
                    value={f2}
                    onChangeText={(t) => handleChannelEdit(2, t)}
                    onBlur={handleInputBlur}
                    keyboardType="number-pad"
                    maxLength={3}
                    accessibilityLabel={format === 'RGB' ? 'Green' : 'Saturation'}
                    style={[styles.numCell, { color: ui.headerText }]}
                  />
                  <View style={[styles.inputDivider, { backgroundColor: ui.divider }]} />
                  <TextInput
                    value={f3}
                    onChangeText={(t) => handleChannelEdit(3, t)}
                    onBlur={handleInputBlur}
                    keyboardType="number-pad"
                    maxLength={3}
                    accessibilityLabel={
                      format === 'RGB'
                        ? 'Blue'
                        : format === 'HSL'
                        ? 'Lightness'
                        : 'Brightness'
                    }
                    style={[styles.numCell, { color: ui.headerText }]}
                  />
                </>
              )}
            </View>
          </View>

          {/* 5. Saved Colors Header */}
          <View style={styles.savedHeader}>
            <Text style={[styles.savedTitle, { color: ui.headerText }]}>
              Saved Colors
            </Text>
            <Pressable
              onPress={() => void addSavedColor(currentHex)}
              accessibilityLabel="Save current color"
              style={styles.addBtn}
            >
              <Plus size={20} strokeWidth={1.8} color={ui.headerText} />
            </Pressable>
          </View>

          {/* 6. Swatches Row */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.swatchesRow}
          >
            {displaySwatches.map((hex) => {
              const selected = hex.toUpperCase() === currentHex.toUpperCase();
              return (
                <Pressable
                  key={hex}
                  onPress={() => {
                    const parsed = parseHexToHsva(hex, hsvaRef.current.h);
                    if (parsed) {
                      isTypingRef.current = false;
                      updateDraftHsv({ ...parsed, a: 1 });
                    }
                  }}
                  onLongPress={() => void removeSavedColor(hex)}
                  accessibilityLabel={`Color swatch ${hex}`}
                  accessibilityHint="Tap to select, long press to remove"
                  style={styles.swatchTouch}
                >
                  <View
                    style={[
                      styles.swatchRing,
                      selected && {
                        borderWidth: 2,
                        borderColor: hex,
                      },
                    ]}
                  >
                    <View style={[styles.swatchCircle, { backgroundColor: hex }]} />
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* 7. Live Button Preview + Apply Action */}
          <View style={[styles.footerRow, { borderTopColor: ui.divider }]}>
            <View style={styles.previewWrap}>
              <Text style={[styles.previewLabel, { color: ui.subText }]}>
                Preview
              </Text>
              <View
                style={[styles.previewBtn, { backgroundColor: currentHex }]}
                accessibilityLabel={`Button preview ${currentHex}`}
              >
                <Text style={[styles.previewBtnText, { color: previewTextColor }]}>
                  Start Focus
                </Text>
              </View>
            </View>

            <Pressable
              onPress={handleApply}
              accessibilityLabel="Apply selected color"
              style={({ pressed }) => [
                styles.applyBtn,
                {
                  backgroundColor: currentHex,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <Text style={[styles.applyBtnText, { color: previewTextColor }]}>
                Apply
              </Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingBottom: 16,
  },
  card: {
    width: '100%',
    borderRadius: 12,
    padding: 20,
    shadowColor: '#000000',
    shadowOpacity: 0.08,
    shadowRadius: 40,
    shadowOffset: { width: 0, height: 12 },
    elevation: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  headerTitle: {
    fontSize: 18,
    fontFamily: 'Inter_600SemiBold',
  },
  closeBtn: {
    width: 44,
    height: 44,
    marginRight: -12,
    marginVertical: -10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorAreaWrap: {
    width: '100%',
    height: 228,
    position: 'relative',
  },
  colorArea: {
    width: '100%',
    height: 228,
    borderRadius: 10,
    overflow: 'hidden',
  },
  areaThumb: {
    position: 'absolute',
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 5,
    borderColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOpacity: 0.25,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  hueSliderTouch: {
    width: '100%',
    height: 28,
    marginTop: 18,
    justifyContent: 'center',
    position: 'relative',
  },
  sliderTrack: {
    width: '100%',
    height: 12,
    borderRadius: 6,
    overflow: 'hidden',
  },
  sliderThumb: {
    position: 'absolute',
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOpacity: 0.22,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 3,
  },
  sliderThumbDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 40,
    marginTop: 16,
    gap: 8,
    zIndex: 10,
  },
  dropdownWrap: {
    position: 'relative',
    zIndex: 20,
  },
  formatBtn: {
    height: 40,
    paddingHorizontal: 10,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  formatText: {
    fontSize: 13,
    fontFamily: 'Inter_700Bold',
  },
  formatMenu: {
    position: 'absolute',
    bottom: 44,
    left: 0,
    width: 84,
    borderRadius: 8,
    borderWidth: 1,
    overflow: 'hidden',
    elevation: 8,
    zIndex: 30,
  },
  formatMenuItem: {
    height: 38,
    paddingHorizontal: 12,
    justifyContent: 'center',
  },
  formatMenuLabel: {
    fontSize: 13,
  },
  segmentedInputs: {
    flex: 1,
    height: 40,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
  },
  inputDivider: {
    width: 1,
    height: '100%',
  },
  numCell: {
    flex: 1,
    height: 40,
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
    textAlign: 'center',
    padding: 0,
    fontVariant: ['tabular-nums'],
  },
  hexCell: {
    flex: 1,
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  prefixSymbol: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
    marginRight: 3,
  },
  cellInput: {
    flex: 1,
    height: 40,
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
    padding: 0,
    fontVariant: ['tabular-nums'],
  },
  savedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    marginBottom: 4,
  },
  savedTitle: {
    fontSize: 16,
    fontFamily: 'Inter_500Medium',
  },
  addBtn: {
    width: 44,
    height: 44,
    marginRight: -12,
    marginVertical: -10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 0,
    paddingVertical: 2,
  },
  swatchTouch: {
    width: 32,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchRing: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 2,
  },
  swatchCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  previewWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  previewLabel: {
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
  },
  previewBtn: {
    height: 34,
    paddingHorizontal: 14,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewBtnText: {
    fontSize: 12,
    fontFamily: 'Inter_600SemiBold',
  },
  applyBtn: {
    minWidth: 96,
    height: 44,
    paddingHorizontal: 20,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyBtnText: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
  },
});
