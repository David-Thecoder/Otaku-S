// Web-only Ionicons for the offline bundle: a tiny icon-font component backed by
// the Expo glyph map. Icons are decorative (aria-hidden) so buttons keep clean
// accessible names such as "Lancer le quiz".
import React from 'react';
import { Text } from 'react-native';
import glyphMap from '../node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/Ionicons.json';

const glyphs = glyphMap;

export function Ionicons({ name, size = 20, color = 'currentColor', style }) {
  const code = glyphs[name];
  const glyph = typeof code === 'number' ? String.fromCharCode(code) : '';
  return (
    <Text
      aria-hidden
      selectable={false}
      style={[{ fontFamily: 'Ionicons', fontSize: size, lineHeight: size, color, fontStyle: 'normal', fontWeight: 'normal' }, style]}
    >
      {glyph}
    </Text>
  );
}

export default Ionicons;
