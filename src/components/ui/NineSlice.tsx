// Imagen 9-slice (StyleBoxTexture de Godot): las esquinas no se deforman y el centro se estira.
// React Native solo soporta capInsets en iOS, por eso se compone con 9 recortes.
import React, { useState } from 'react';
import { Image, ImageSourcePropType, LayoutChangeEvent, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

interface Props {
  source: ImageSourcePropType;
  /** Tamaño original de la textura en píxeles */
  texW: number;
  texH: number;
  /** Margen de la textura en píxeles (texture_margin de Godot) */
  cap: number;
  /** Tamaño en pantalla de ese margen (dp) */
  capDp: number;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}

export const NineSlice = ({ source, texW, texH, cap, capDp, style, children }: Props) => {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (Math.abs(width - size.w) > 0.5 || Math.abs(height - size.h) > 0.5) setSize({ w: width, h: height });
  };

  const pieces: React.ReactNode[] = [];
  if (size.w > 0) {
    const c = Math.min(capDp, size.w / 2, size.h / 2);
    const xs = [0, c, size.w - c, size.w]; // destino
    const ys = [0, c, size.h - c, size.h];
    const sx = [0, cap, texW - cap, texW]; // origen
    const sy = [0, cap, texH - cap, texH];
    for (let r = 0; r < 3; r++) {
      for (let col = 0; col < 3; col++) {
        const pw = xs[col + 1] - xs[col];
        const ph = ys[r + 1] - ys[r];
        if (pw <= 0 || ph <= 0) continue;
        const kx = pw / (sx[col + 1] - sx[col]);
        const ky = ph / (sy[r + 1] - sy[r]);
        pieces.push(
          <View key={`${r}${col}`} style={{ position: 'absolute', left: xs[col], top: ys[r], width: pw, height: ph, overflow: 'hidden' }}>
            <Image
              source={source}
              fadeDuration={0}
              style={{ position: 'absolute', width: texW * kx, height: texH * ky, left: -sx[col] * kx, top: -sy[r] * ky }}
            />
          </View>,
        );
      }
    }
  }

  return (
    <View style={style} onLayout={onLayout}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {pieces}
      </View>
      {children}
    </View>
  );
};
