import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { colors } from '../../utils/colors';
import { speedAt } from '../../utils/activityAnalysis';
import type { TrackPoint } from '../../utils/activity';
import { formatElevation, formatSpeed, SPEED_UNITS } from '../../utils/units';
import { useSettingsStore } from '../../stores/settingsStore';
import { TerrainMap } from '../map/TerrainMap';
import { useI18n } from '../../i18n';

interface ReplayPlayerProps {
  points: TrackPoint[];
}

export default function ReplayPlayer({ points }: ReplayPlayerProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const { speedUnit } = useSettingsStore();
  const { t } = useI18n();

  const totalPoints = points.length;
  const progress = totalPoints > 1 ? (currentIndex / (totalPoints - 1)) * 100 : 0;

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, []);

  // Update position when playing
  useEffect(() => {
    if (isPlaying && currentIndex < totalPoints - 1) {
      intervalRef.current = setInterval(() => {
        setCurrentIndex((prev) => Math.min(prev + 1, totalPoints - 1));
      }, 1000 / playbackSpeed);
    } else if (isPlaying) {
      // Arrivé au bout : le bouton redevient « lecture ».
      setIsPlaying(false);
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [isPlaying, playbackSpeed, currentIndex, totalPoints]);

  const handlePlayPause = () => {
    if (currentIndex >= totalPoints - 1) {
      // Restart from beginning
      setCurrentIndex(0);
    }
    setIsPlaying(!isPlaying);
  };

  const handleRestart = () => {
    setIsPlaying(false);
    setCurrentIndex(0);
  };

  const handleSpeedChange = () => {
    const speeds = [1, 2, 5, 10, 30];
    const currentIndex = speeds.indexOf(playbackSpeed);
    const nextIndex = (currentIndex + 1) % speeds.length;
    setPlaybackSpeed(speeds[nextIndex]);
  };

  const handleSeek = (direction: 'forward' | 'backward') => {
    const step = 10;
    setCurrentIndex((prev) => {
      if (direction === 'forward') {
        return Math.min(prev + step, totalPoints - 1);
      } else {
        return Math.max(prev - step, 0);
      }
    });
  };

  const formatTime = (index: number) => {
    if (points.length === 0) return '0:00';
    const point = points[index];
    const elapsed = (point.timestamp.getTime() - points[0].timestamp.getTime()) / 1000;
    // Toujours en minutes, même au-delà d'une heure.
    return `${Math.floor(elapsed / 60)}:${Math.floor(elapsed % 60).toString().padStart(2, '0')}`;
  };

  const currentPoint = points[currentIndex];
  const currentSpeed = speedAt(points, currentIndex);

  return (
    <View style={styles.container}>
      {totalPoints >= 2 && (
        <View style={styles.map} accessible accessibilityLabel={t.replay.position}>
          <TerrainMap points={points} marker={currentPoint} />
        </View>
      )}

      {/* Progress Bar */}
      <View style={styles.progressContainer}>
        <View
          style={styles.progressBar}
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={t.replay.progress}
          accessibilityValue={{ min: 0, max: 100, now: Math.round(progress) }}
        >
          <View style={[styles.progressFill, { width: `${progress}%` }]} />
        </View>
        <View style={styles.timeRow}>
          <Text style={styles.timeText}>{formatTime(currentIndex)}</Text>
          <Text style={styles.timeText}>{formatTime(totalPoints - 1)}</Text>
        </View>
      </View>

      {/* Current Stats */}
      {currentPoint && (
        <View style={styles.statsRow}>
          <View style={styles.statItem} accessible>
            <MaterialIcons name="speed" size={16} color={colors.primary} />
            <Text style={styles.statValue}>
              {currentSpeed === null ? '--' : formatSpeed(currentSpeed, speedUnit)} {SPEED_UNITS[speedUnit].short}
            </Text>
          </View>
          {currentPoint.heart_rate && (
            <View style={styles.statItem} accessible>
              <MaterialIcons name="favorite" size={16} color={colors.error} />
              <Text style={styles.statValue}>{currentPoint.heart_rate} bpm</Text>
            </View>
          )}
          <View style={styles.statItem} accessible>
            <MaterialIcons name="trending-up" size={16} color={colors.primary} />
            <Text style={styles.statValue}>{formatElevation(currentPoint.altitude_m, speedUnit)}</Text>
          </View>
        </View>
      )}

      {/* Controls */}
      <View style={styles.controls}>
        <TouchableOpacity style={styles.controlButton} onPress={() => handleSeek('backward')} accessibilityRole="button" accessibilityLabel={t.replay.back}>
          <MaterialIcons name="replay-10" size={24} color={colors.onSurface} />
        </TouchableOpacity>

        <TouchableOpacity style={[styles.controlButton, styles.playButton]} onPress={handlePlayPause} accessibilityRole="button" accessibilityLabel={isPlaying ? t.replay.pause : t.replay.play}>
          <MaterialIcons
            name={isPlaying ? 'pause' : 'play-arrow'}
            size={32}
            color={colors.white}
          />
        </TouchableOpacity>

        <TouchableOpacity style={styles.controlButton} onPress={() => handleSeek('forward')} accessibilityRole="button" accessibilityLabel={t.replay.forward}>
          <MaterialIcons name="forward-10" size={24} color={colors.onSurface} />
        </TouchableOpacity>

        <TouchableOpacity style={styles.controlButton} onPress={handleRestart} accessibilityRole="button" accessibilityLabel={t.replay.restart}>
          <MaterialIcons name="replay" size={24} color={colors.onSurface} />
        </TouchableOpacity>

        <TouchableOpacity style={[styles.controlButton, styles.speedButton]} onPress={handleSpeedChange} accessibilityRole="button" accessibilityLabel={t.replay.speed(playbackSpeed)}>
          <Text style={styles.speedText}>{playbackSpeed}x</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.surfaceContainerLowest,
    borderRadius: 16,
    padding: 16,
    gap: 16,
  },
  map: {
    height: 220,
    borderRadius: 12,
    overflow: 'hidden',
  },
  progressContainer: {
    gap: 8,
  },
  progressBar: {
    height: 4,
    backgroundColor: colors.surfaceContainerHigh,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: 2,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  timeText: {
    fontSize: 12,
    fontFamily: 'Lexend',
    fontWeight: '600',
    color: colors.onSurfaceVariant,
    fontVariant: ['tabular-nums'],
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 8,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statValue: {
    fontSize: 14,
    fontFamily: 'Lexend',
    fontWeight: '700',
    color: colors.onSurface,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  controlButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.surfaceContainerHigh,
    justifyContent: 'center',
    alignItems: 'center',
  },
  playButton: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.primary,
  },
  speedButton: {
    backgroundColor: colors.primary,
  },
  speedText: {
    fontSize: 14,
    fontFamily: 'Lexend',
    fontWeight: '800',
    color: colors.white,
  },
});
