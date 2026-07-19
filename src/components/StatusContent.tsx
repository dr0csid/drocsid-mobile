import React from 'react';
import { Text, TextStyle } from 'react-native';

interface StatusContentProps {
  content: string | undefined | null;
  style?: TextStyle;
  numberOfLines?: number;
}

export const StatusContent: React.FC<StatusContentProps> = ({ content, style, numberOfLines = 1 }) => {
  if (!content) return null;
  
  // Clean markdown if needed for simple rendering, or just render as is
  // React Native Text will render emojis naturally
  return (
    <Text numberOfLines={numberOfLines} style={[{ color: '#a1a1aa' }, style]}>
      {content}
    </Text>
  );
};
