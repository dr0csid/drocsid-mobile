import React, { useState, useEffect } from 'react';
import { View } from 'react-native';
import Slider from '@react-native-community/slider';
import { Volume2 } from 'lucide-react-native';

interface StreamVolumeSliderProps {
  userId: string;
  initialVolume: number;
  onVolumeChange: (userId: string, volume: number) => void;
  isFullScreen?: boolean;
}

export const StreamVolumeSlider: React.FC<StreamVolumeSliderProps> = ({ userId, initialVolume, onVolumeChange, isFullScreen }) => {
  const [localVal, setLocalVal] = useState(initialVolume);

  useEffect(() => {
    setLocalVal(initialVolume);
  }, [initialVolume]);

  return (
    <View pointerEvents="auto" className={`absolute ${isFullScreen ? 'bottom-8 left-8 right-8 bg-zinc-950/85 rounded-2xl px-6 py-4' : 'bottom-3 left-3 bg-black/60 rounded-full px-3 py-1 w-36'} flex-row items-center border ${isFullScreen ? 'border-zinc-800/80' : 'border-zinc-700/50'}`}>
      <Volume2 size={isFullScreen ? 20 : 12} color="#a1a1aa" />
      <Slider
        style={{height: isFullScreen ? 40 : 30, flex: 1, marginLeft: isFullScreen ? 12 : 8, marginRight: isFullScreen ? 8 : 4}}
        minimumValue={0}
        maximumValue={10}
        value={localVal}
        onValueChange={setLocalVal}
        onSlidingComplete={(val) => onVolumeChange(userId, val)}
        minimumTrackTintColor="#d4d4d8"
        maximumTrackTintColor="#52525b"
        thumbTintColor="#fff"
      />
    </View>
  );
};
