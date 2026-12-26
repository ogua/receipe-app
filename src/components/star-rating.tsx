import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button, Card, Icon, Input } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { useUserStore } from '@/stores/user-store';

export function Stars({ value, size = 16 }: { value: number; size?: number }) {
  const theme = useTheme();
  return (
    <View style={styles.row} accessible accessibilityLabel={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Icon key={n} name={n <= value ? 'starFill' : 'star'} size={size} color={theme.star} />
      ))}
    </View>
  );
}

/**
 * Port of the StarRating Livewire component: 1–5 stars plus an optional note
 * (max 1000 chars), one rating per recipe (upsert). Stored on the phone only.
 */
export function StarRating({ recipeId }: { recipeId: number }) {
  const theme = useTheme();
  const existing = useUserStore((s) => s.ratings.get(recipeId));
  const rate = useUserStore((s) => s.rate);
  const [stars, setStars] = useState(existing?.stars ?? 0);
  const [comment, setComment] = useState(existing?.comment ?? '');
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    if (stars < 1 || stars > 5) {
      setError('Pick between 1 and 5 stars.');
      return;
    }
    setError(null);
    await rate(recipeId, stars, comment.trim() || null);
    setSaved(true);
  };

  return (
    <Card>
      <ThemedText type="heading">{existing ? 'Your rating' : 'Rate this recipe'}</ThemedText>
      <View style={styles.row} accessibilityRole="adjustable" accessibilityLabel="Stars" accessibilityValue={{ min: 0, max: 5, now: stars }}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable
            key={n}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={`${n} star${n > 1 ? 's' : ''}`}
            onPress={() => {
              setStars(n);
              setSaved(false);
            }}>
            <Icon name={n <= stars ? 'starFill' : 'star'} size={32} color={theme.star} />
          </Pressable>
        ))}
      </View>
      <Input
        value={comment}
        onChangeText={(t) => {
          setComment(t);
          setSaved(false);
        }}
        placeholder="Notes for next time (optional)"
        multiline
        maxLength={1000}
        error={error}
      />
      <Button
        title={saved ? 'Saved' : existing ? 'Update rating' : 'Save rating'}
        icon={saved ? 'check' : undefined}
        variant={saved ? 'secondary' : 'primary'}
        onPress={save}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 4, alignItems: 'center' },
});
