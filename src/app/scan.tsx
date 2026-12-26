import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Banner, Button, Card, Chip, ChipRow, Screen } from '@/components/ui';
import { Radii, Spacing } from '@/constants/theme';
import { useOnline } from '@/hooks/use-online';
import { useTheme } from '@/hooks/use-theme';
import { recognizeIngredients, RecognizeError, type Recognition } from '@/services/recognize';
import { useCatalogue } from '@/stores/catalogue-store';
import { useFinderStore } from '@/stores/finder-store';

/** Photo or screenshot → AI-recognised ingredients → review → finder. */
export default function ScanScreen() {
  const theme = useTheme();
  const online = useOnline();
  const catalogue = useCatalogue();
  const addIngredients = useFinderStore((s) => s.addIngredients);

  const [uri, setUri] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Recognition | null>(null);
  const [kept, setKept] = useState<number[]>([]);

  const pick = async (camera: boolean) => {
    if (camera) {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Camera access needed', 'Allow camera access in Settings, or choose a photo instead.');
        return;
      }
    }
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.9 };
    const picked = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (picked.canceled) return;

    const pickedUri = picked.assets[0].uri;
    setUri(pickedUri);
    setResult(null);
    setError(null);
    setBusy(true);
    try {
      const r = await recognizeIngredients(catalogue, pickedUri);
      setResult(r);
      setKept(r.ids);
    } catch (e) {
      setError(e instanceof RecognizeError ? e.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const useThese = () => {
    addIngredients(kept, result?.unresolved ?? []);
    router.back();
  };

  return (
    <Screen
      footer={
        result && (kept.length > 0 || result.unresolved.length > 0) ? (
          <Button title={`Use ${kept.length} ingredient${kept.length === 1 ? '' : 's'}`} icon="check" size="lg" onPress={useThese} disabled={kept.length === 0} />
        ) : undefined
      }>
      {!online ? (
        <Banner icon="offline">Photo scanning needs the internet. You can still type your ingredients on the Find screen.</Banner>
      ) : null}

      <ThemedText themeColor="textSecondary">
        Snap your fridge, counter or leftovers — or pick a screenshot of a shopping list. We’ll pick out the ingredients for you to
        check.
      </ThemedText>

      <View style={styles.row}>
        <Button title="Take photo" icon="camera" style={styles.flex} disabled={!online || busy} onPress={() => pick(true)} />
        <Button title="Choose photo" icon="photoLibrary" variant="secondary" style={styles.flex} disabled={!online || busy} onPress={() => pick(false)} />
      </View>

      {uri ? (
        <View>
          <Image source={{ uri }} style={styles.preview} contentFit="cover" />
          {busy ? (
            <View style={[styles.overlay, { backgroundColor: theme.background + 'CC' }]}>
              <ActivityIndicator color={theme.primary} size="large" />
              <ThemedText type="label">Recognising ingredients…</ThemedText>
            </View>
          ) : null}
        </View>
      ) : null}

      {error ? <Banner icon="warning" tone="danger">{error}</Banner> : null}

      {result ? (
        <Card>
          <ThemedText type="heading">Found {result.ids.length} ingredient{result.ids.length === 1 ? '' : 's'}</ThemedText>
          {result.ids.length > 0 ? (
            <>
              <ThemedText type="small" themeColor="textSecondary">
                Tap to remove anything we got wrong.
              </ThemedText>
              <ChipRow>
                {result.ids.map((id) => (
                  <Chip
                    key={id}
                    label={catalogue.ingredients.get(id)?.name ?? '?'}
                    selected={kept.includes(id)}
                    onPress={() => setKept(kept.includes(id) ? kept.filter((k) => k !== id) : [...kept, id])}
                  />
                ))}
              </ChipRow>
            </>
          ) : (
            <ThemedText themeColor="textSecondary">Nothing we recognise. Try a closer, well-lit photo.</ThemedText>
          )}
          {result.unresolved.length > 0 ? (
            <>
              <ThemedText type="small" themeColor="textSecondary">
                Also spotted (not in your library yet):
              </ThemedText>
              <ChipRow>
                {result.unresolved.map((t) => (
                  <Chip key={t} label={t} tone="accent" />
                ))}
              </ChipRow>
            </>
          ) : null}
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: Spacing.two },
  flex: { flex: 1 },
  preview: { width: '100%', height: 260, borderRadius: Radii.lg },
  overlay: { ...StyleSheet.absoluteFill, borderRadius: Radii.lg, alignItems: 'center', justifyContent: 'center', gap: Spacing.two },
});
