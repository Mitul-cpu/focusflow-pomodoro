import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Image,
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
import { ChevronDown, Pipette, Plus, X } from 'lucide-react-native';
import Svg, { Defs, LinearGradient, Pattern, Rect, Stop } from 'react-native-svg';
import * as UPNG from 'upng-js';
import { captureRef } from 'react-native-view-shot';
import { useApp } from '@/context/AppContext';
import { DEFAULT_SAVED_COLORS } from '@/theme/colors';
import { useTheme } from '@/theme/ThemeContext';
import {
  base64ToUint8Array,
  clamp,
  hslaToHsva,
  HSVA,
  hsvaToCssRgba,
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

interface SnapshotData {
  uri: string;
  width: number;
  height: number;
  rgba: Uint8Array;
}

export function ColorPicker({
  visible = true,
  initialColor = DEFAULT_COLOR,
  onChange,
  onClose,
}: ColorPickerProps) {
  const { colors: themeColors, resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  const { savedColors, addSavedColor, removeSavedColor, appRootRef, showToast } =
    useApp();
  const { width: screenW, height: screenH } = useWindowDimensions();

  // Palette tokens tuned for light (#FCFCFC spec) and true-black dark mode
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

  // One source of truth: HSVA
  const [hsva, setHsva] = useState<HSVA>(() =>
    parseHexToHsva(initialColor || DEFAULT_COLOR, 240) ?? {
      h: 240,
      s: 0.57,
      v: 0.84,
      a: 1,
    }
  );
  const hsvaRef = useRef(hsva);
  hsvaRef.current = hsva;

  const [format, setFormat] = useState<ColorFormat>('RGB');
  const [formatMenuOpen, setFormatMenuOpen] = useState(false);

  // Editable text fields (synced from HSVA when not actively typing)
  const [hexText, setHexText] = useState('');
  const [f1, setF1] = useState('');
  const [f2, setF2] = useState('');
  const [f3, setF3] = useState('');
  const [alphaText, setAlphaText] = useState('100');
  const isTypingRef = useRef(false);

  // Layout widths measured dynamically for pixel-accurate drag mapping
  const [areaWidth, setAreaWidth] = useState(320);
  const [sliderWidth, setSliderWidth] = useState(260);
  const areaWidthRef = useRef(320);
  areaWidthRef.current = areaWidth;
  const sliderWidthRef = useRef(260);
  sliderWidthRef.current = sliderWidth;

  // Eyedropper state
  const [snapshot, setSnapshot] = useState<SnapshotData | null>(null);
  const [loupePos, setLoupePos] = useState<{ x: number; y: number; hex: string } | null>(
    null
  );
  const snapshotRef = useRef<SnapshotData | null>(null);
  snapshotRef.current = snapshot;

  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  // Re-initialize when opened with a new initialColor
  useEffect(() => {
    if (visible) {
      const parsed = parseHexToHsva(initialColor || DEFAULT_COLOR, 240) ?? {
        h: 240,
        s: 0.57,
        v: 0.84,
        a: 1,
      };
      hsvaRef.current = parsed;
      setHsva(parsed);
      setFormatMenuOpen(false);
    }
  }, [visible, initialColor]);

  // Sync text inputs whenever HSVA or format changes (unless user is mid-typing)
  useEffect(() => {
    if (isTypingRef.current) return;
    const rgba = hsvaToRgba(hsva);
    const hsla = hsvaToHsla(hsva);
    setHexText(hsvaToHex(hsva, false).replace('#', ''));
    setAlphaText(String(Math.round(hsva.a * 100)));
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

  const commitHsva = useCallback((next: HSVA) => {
    const clamped: HSVA = {
      h: ((next.h % 360) + 360) % 360,
      s: clamp(next.s, 0, 1),
      v: clamp(next.v, 0, 1),
      a: clamp(next.a, 0, 1),
    };
    hsvaRef.current = clamped;
    setHsva(clamped);
    onChangeRef.current(hsvaToHex(clamped, false));
  }, []);

  // --- 2D Saturation / Brightness Area PanResponder ---
  const areaStartRef = useRef({ x: 0, y: 0 });
  const areaPan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (evt) => {
        const { locationX, locationY } = evt.nativeEvent;
        areaStartRef.current = { x: locationX, y: locationY };
        const w = Math.max(1, areaWidthRef.current);
        const h = 256;
        commitHsva({
          ...hsvaRef.current,
          s: clamp(locationX / w, 0, 1),
          v: clamp(1 - locationY / h, 0, 1),
        });
      },
      onPanResponderMove: (_, gesture) => {
        const w = Math.max(1, areaWidthRef.current);
        const h = 256;
        const x = areaStartRef.current.x + gesture.dx;
        const y = areaStartRef.current.y + gesture.dy;
        commitHsva({
          ...hsvaRef.current,
          s: clamp(x / w, 0, 1),
          v: clamp(1 - y / h, 0, 1),
        });
      },
    })
  ).current;

  // --- Hue Slider PanResponder ---
  const hueStartRef = useRef(0);
  const huePan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (evt) => {
        const x = evt.nativeEvent.locationX;
        hueStartRef.current = x;
        const w = Math.max(1, sliderWidthRef.current);
        commitHsva({ ...hsvaRef.current, h: clamp(x / w, 0, 1) * 360 });
      },
      onPanResponderMove: (_, gesture) => {
        const w = Math.max(1, sliderWidthRef.current);
        const x = hueStartRef.current + gesture.dx;
        commitHsva({ ...hsvaRef.current, h: clamp(x / w, 0, 1) * 360 });
      },
    })
  ).current;

  // --- Alpha Slider PanResponder ---
  const alphaStartRef = useRef(0);
  const alphaPan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (evt) => {
        const x = evt.nativeEvent.locationX;
        alphaStartRef.current = x;
        const w = Math.max(1, sliderWidthRef.current);
        commitHsva({ ...hsvaRef.current, a: clamp(x / w, 0, 1) });
      },
      onPanResponderMove: (_, gesture) => {
        const w = Math.max(1, sliderWidthRef.current);
        const x = alphaStartRef.current + gesture.dx;
        commitHsva({ ...hsvaRef.current, a: clamp(x / w, 0, 1) });
      },
    })
  ).current;

  // --- Eyedropper (Snapshot + Pure-JS PNG Decode + Magnifier) ---
  const samplePixelAt = useCallback((x: number, y: number): string | null => {
    const snap = snapshotRef.current;
    if (!snap) return null;
    const px = Math.floor(clamp(x / screenW, 0, 0.999) * snap.width);
    const py = Math.floor(clamp(y / screenH, 0, 0.999) * snap.height);
    const idx = (py * snap.width + px) * 4;
    if (idx + 2 >= snap.rgba.length) return null;
    const r = snap.rgba[idx];
    const g = snap.rgba[idx + 1];
    const b = snap.rgba[idx + 2];
    const hex = hsvaToHex(rgbaToHsva({ r, g, b, a: 1 }, hsvaRef.current.h), false);
    return hex;
  }, [screenW, screenH]);

  const eyedropperPan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (evt) => {
        const { pageX, pageY } = evt.nativeEvent;
        const hex = samplePixelAt(pageX, pageY);
        if (hex) {
          setLoupePos({ x: pageX, y: pageY, hex });
        }
      },
      onPanResponderMove: (evt) => {
        const { pageX, pageY } = evt.nativeEvent;
        const hex = samplePixelAt(pageX, pageY);
        if (hex) {
          setLoupePos({ x: pageX, y: pageY, hex });
        }
      },
      onPanResponderRelease: (evt) => {
        const { pageX, pageY } = evt.nativeEvent;
        const hex = samplePixelAt(pageX, pageY);
        if (hex) {
          const parsed = parseHexToHsva(hex, hsvaRef.current.h);
          if (parsed) commitHsva({ ...parsed, a: hsvaRef.current.a });
          showToast(`Picked ${hex}`);
        }
        setLoupePos(null);
        setSnapshot(null);
      },
      onPanResponderTerminate: () => {
        setLoupePos(null);
        setSnapshot(null);
      },
    })
  ).current;

  const handleOpenEyedropper = async () => {
    if (Platform.OS === 'web') {
      showToast('Eyedropper works on mobile app');
      return;
    }
    try {
      if (!appRootRef.current) {
        showToast('Screen snapshot unavailable');
        return;
      }
      const base64 = await captureRef(appRootRef.current, {
        format: 'png',
        quality: 0.7,
        result: 'base64',
        width: 220,
      });
      const bytes = base64ToUint8Array(base64);
      const decoded = UPNG.decode(bytes.buffer as ArrayBuffer);
      const frames = UPNG.toRGBA8(decoded);
      if (!frames?.[0]) {
        showToast('Could not read snapshot pixels');
        return;
      }
      setSnapshot({
        uri: `data:image/png;base64,${base64}`,
        width: decoded.width,
        height: decoded.height,
        rgba: new Uint8Array(frames[0]),
      });
      setLoupePos({
        x: screenW / 2,
        y: screenH / 2,
        hex: hsvaToHex(hsvaRef.current, false),
      });
    } catch {
      showToast('Could not capture screen');
    }
  };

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
        commitHsva(
          rgbaToHsva({ r: n1, g: n2, b: n3, a: hsvaRef.current.a }, hsvaRef.current.h)
        );
      }
    } else if (format === 'HSL') {
      if (n1 <= 360 && n2 <= 100 && n3 <= 100) {
        commitHsva(hslaToHsva({ h: n1, s: n2, l: n3, a: hsvaRef.current.a }));
      }
    } else if (format === 'HSB') {
      if (n1 <= 360 && n2 <= 100 && n3 <= 100) {
        commitHsva({ h: n1, s: n2 / 100, v: n3 / 100, a: hsvaRef.current.a });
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
        commitHsva({ ...parsed, a: hsvaRef.current.a });
      }
    }
  };

  const handleAlphaEdit = (val: string) => {
    isTypingRef.current = true;
    const digits = val.replace(/[^0-9]/g, '').slice(0, 3);
    setAlphaText(digits);
    const n = parseInt(digits, 10);
    if (!Number.isNaN(n) && n >= 0 && n <= 100) {
      commitHsva({ ...hsvaRef.current, a: n / 100 });
    }
  };

  const handleInputBlur = () => {
    isTypingRef.current = false;
    // Snap displayed strings back to valid HSVA source of truth
    const rgba = hsvaToRgba(hsvaRef.current);
    const hsla = hsvaToHsla(hsvaRef.current);
    setHexText(hsvaToHex(hsvaRef.current, false).replace('#', ''));
    setAlphaText(String(Math.round(hsvaRef.current.a * 100)));
    if (format === 'RGB') {
      setF1(String(rgba.r)); setF2(String(rgba.g)); setF3(String(rgba.b));
    } else if (format === 'HSL') {
      setF1(String(hsla.h)); setF2(String(hsla.s)); setF3(String(hsla.l));
    } else if (format === 'HSB') {
      setF1(String(Math.round(hsvaRef.current.h)));
      setF2(String(Math.round(hsvaRef.current.s * 100)));
      setF3(String(Math.round(hsvaRef.current.v * 100)));
    }
  };

  const pureHueHex = useMemo(
    () => hsvaToHex({ h: hsva.h, s: 1, v: 1, a: 1 }, false),
    [hsva.h]
  );
  const currentHex = useMemo(() => hsvaToHex(hsva, false), [hsva]);
  const currentCss = useMemo(() => hsvaToCssRgba(hsva), [hsva]);

  const thumbX = hsva.s * areaWidth;
  const thumbY = (1 - hsva.v) * 256;
  const hueX = (hsva.h / 360) * sliderWidth;
  const alphaX = hsva.a * sliderWidth;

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

          {/* 2. True HSV 2D Color Area (256 high, 10 radius) */}
          <View style={styles.colorAreaWrap}>
            <View
              onLayout={(e: LayoutChangeEvent) =>
                setAreaWidth(e.nativeEvent.layout.width)
              }
              {...areaPan.panHandlers}
              accessibilityLabel="Saturation and brightness area"
              style={styles.colorArea}
            >
              <Svg width="100%" height={256} style={StyleSheet.absoluteFill}>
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
                <Rect x="0" y="0" width="100%" height={256} fill="url(#cpSat)" />
                <Rect x="0" y="0" width="100%" height={256} fill="url(#cpVal)" />
              </Svg>
            </View>

            <View
              pointerEvents="none"
              style={[
                styles.areaThumb,
                {
                  backgroundColor: currentHex,
                  left: clamp(thumbX - 13, -13, areaWidth - 13),
                  top: clamp(thumbY - 13, -13, 256 - 13),
                },
              ]}
            />
          </View>

          {/* 3. Eyedropper + Stacked Hue & Alpha Sliders */}
          <View style={styles.sliderRow}>
            <Pressable
              onPress={() => void handleOpenEyedropper()}
              accessibilityLabel="Sample color from screen"
              style={styles.eyedropperBtn}
            >
              <Pipette size={20} strokeWidth={1.8} color={ui.icon} />
            </Pressable>

            <View
              style={styles.slidersStack}
              onLayout={(e: LayoutChangeEvent) =>
                setSliderWidth(e.nativeEvent.layout.width)
              }
            >
              {/* Hue Slider */}
              <View
                {...huePan.panHandlers}
                hitSlop={{ top: 9, bottom: 9 }}
                accessibilityLabel="Hue slider"
                style={styles.sliderTouch}
              >
                <View style={styles.sliderTrack}>
                  <Svg width="100%" height={10} style={StyleSheet.absoluteFill}>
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
                    <Rect x="0" y="0" width="100%" height={10} rx={5} fill="url(#cpHue)" />
                  </Svg>
                </View>
                <View
                  pointerEvents="none"
                  style={[
                    styles.sliderThumb,
                    { left: clamp(hueX - 10, 0, Math.max(0, sliderWidth - 20)) },
                  ]}
                >
                  <View
                    style={[styles.sliderThumbDot, { backgroundColor: pureHueHex }]}
                  />
                </View>
              </View>

              {/* Alpha Slider over Checkerboard */}
              <View
                {...alphaPan.panHandlers}
                hitSlop={{ top: 9, bottom: 9 }}
                accessibilityLabel="Opacity slider"
                style={[styles.sliderTouch, { marginTop: 0 }]}
              >
                <View style={styles.sliderTrack}>
                  <Svg width="100%" height={10} style={StyleSheet.absoluteFill}>
                    <Defs>
                      <Pattern
                        id="checker"
                        width="8"
                        height="8"
                        patternUnits="userSpaceOnUse"
                      >
                        <Rect x="0" y="0" width="4" height="4" fill="#D4D6DC" />
                        <Rect x="4" y="0" width="4" height="4" fill="#FFFFFF" />
                        <Rect x="0" y="4" width="4" height="4" fill="#FFFFFF" />
                        <Rect x="4" y="4" width="4" height="4" fill="#D4D6DC" />
                      </Pattern>
                      <LinearGradient id="cpAlpha" x1="0" y1="0" x2="1" y2="0">
                        <Stop offset="0" stopColor={currentHex} stopOpacity="0" />
                        <Stop offset="1" stopColor={currentHex} stopOpacity="1" />
                      </LinearGradient>
                    </Defs>
                    <Rect x="0" y="0" width="100%" height={10} rx={5} fill="url(#checker)" />
                    <Rect x="0" y="0" width="100%" height={10} rx={5} fill="url(#cpAlpha)" />
                  </Svg>
                </View>
                <View
                  pointerEvents="none"
                  style={[
                    styles.sliderThumb,
                    { left: clamp(alphaX - 10, 0, Math.max(0, sliderWidth - 20)) },
                  ]}
                >
                  <View
                    style={[styles.sliderThumbDot, { backgroundColor: currentCss }]}
                  />
                </View>
              </View>
            </View>
          </View>

          {/* 4. Format Dropdown & Segmented Input Row (40 high) */}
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
                <>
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
                  <View style={[styles.inputDivider, { backgroundColor: ui.divider }]} />
                </>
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
                  <View style={[styles.inputDivider, { backgroundColor: ui.divider }]} />
                </>
              )}

              <View style={styles.alphaCell}>
                <TextInput
                  value={alphaText}
                  onChangeText={handleAlphaEdit}
                  onBlur={handleInputBlur}
                  keyboardType="number-pad"
                  maxLength={3}
                  accessibilityLabel="Alpha percentage"
                  style={[styles.alphaInput, { color: ui.headerText }]}
                />
                <Text style={[styles.percentSymbol, { color: '#8C8D9A' }]}>%</Text>
              </View>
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

          {/* 6. Swatches Row (22 circles, 10 gap, horizontal scroll) */}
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
                      commitHsva({ ...parsed, a: 1 });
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
        </View>
      </KeyboardAvoidingView>

      {/* Full-Screen Eyedropper Snapshot Overlay with Magnifier */}
      {snapshot ? (
        <Modal visible transparent animationType="fade">
          <View style={styles.snapOverlay} {...eyedropperPan.panHandlers}>
            <Image
              source={{ uri: snapshot.uri }}
              style={StyleSheet.absoluteFill}
              resizeMode="cover"
            />
            {loupePos ? (
              <View
                pointerEvents="none"
                style={[
                  styles.loupe,
                  {
                    left: clamp(loupePos.x - 36, 12, screenW - 84),
                    top: clamp(loupePos.y - 98, 36, screenH - 120),
                    borderColor: '#FFFFFF',
                    backgroundColor: loupePos.hex,
                  },
                ]}
              >
                <Text style={styles.loupeHex}>{loupePos.hex}</Text>
              </View>
            ) : null}
          </View>
        </Modal>
      ) : null}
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
    height: 256,
    position: 'relative',
  },
  colorArea: {
    width: '100%',
    height: 256,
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
  sliderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 18,
    gap: 10,
  },
  eyedropperBtn: {
    width: 44,
    height: 44,
    marginLeft: -10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slidersStack: {
    flex: 1,
    gap: 0,
  },
  sliderTouch: {
    height: 26,
    justifyContent: 'center',
    position: 'relative',
  },
  sliderTrack: {
    height: 10,
    borderRadius: 5,
    overflow: 'hidden',
  },
  sliderThumb: {
    position: 'absolute',
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOpacity: 0.2,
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
    marginTop: 18,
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
    flex: 2.6,
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
  },
  prefixSymbol: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
    marginRight: 2,
  },
  cellInput: {
    flex: 1,
    height: 40,
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
    padding: 0,
    fontVariant: ['tabular-nums'],
  },
  alphaCell: {
    width: 56,
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  alphaInput: {
    width: 30,
    height: 40,
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
    textAlign: 'right',
    padding: 0,
    fontVariant: ['tabular-nums'],
  },
  percentSymbol: {
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
    marginLeft: 1,
  },
  savedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 18,
    marginBottom: 8,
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
  snapOverlay: {
    flex: 1,
    backgroundColor: '#000000',
  },
  loupe: {
    position: 'absolute',
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 10,
  },
  loupeHex: {
    color: '#FFFFFF',
    fontSize: 10,
    fontFamily: 'Inter_700Bold',
    backgroundColor: 'rgba(0,0,0,0.45)',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 4,
    overflow: 'hidden',
  },
});
