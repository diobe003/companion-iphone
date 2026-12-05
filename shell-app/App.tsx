import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Linking from 'expo-linking';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { WebView as RNWebView } from 'react-native-webview';

// (Typed loosely: the package's types lag the newest React types.)
const WebView = RNWebView as any;

// The iPhone app (first version): a real app with its own icon that shows the
// full companion from your PC's server inside it, so voice, video, photos and
// her moving picture all work exactly like the browser version.
//
// Getting connected: run phone-test.bat on the PC and scan the "app" QR code
// with the iPhone Camera; it opens this app with the link. Or paste the link.
// The app remembers the link; when the server restarts with a new link, scan again.

const KEY = 'companion.serverLink';

function linkFromUrl(url: string | null) {
  if (!url) return null;
  try {
    const parsed = Linking.parse(url);
    const u = parsed.queryParams?.u;
    if (typeof u === 'string' && /^https:\/\//.test(u)) return u;
  } catch {}
  return null;
}

export default function App() {
  const [link, setLink] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [draft, setDraft] = useState('');
  const [failed, setFailed] = useState('');
  const web = useRef<any>(null);

  useEffect(() => {
    (async () => {
      const fromOpen = linkFromUrl(await Linking.getInitialURL());
      const saved = await AsyncStorage.getItem(KEY);
      const l = fromOpen || saved;
      if (fromOpen) await AsyncStorage.setItem(KEY, fromOpen);
      setLink(l);
      setReady(true);
    })();
    const sub = Linking.addEventListener('url', async ({ url }) => {
      const l = linkFromUrl(url);
      if (l) {
        await AsyncStorage.setItem(KEY, l);
        setFailed('');
        setLink(l);
      }
    });
    return () => sub.remove();
  }, []);

  const useDraft = async () => {
    const l = draft.trim();
    if (!/^https:\/\//.test(l)) return setFailed('Paste the full link that starts with https://');
    await AsyncStorage.setItem(KEY, l);
    setFailed('');
    setLink(l);
  };

  if (!ready) return <View style={styles.fill} />;

  if (!link || failed) {
    return (
      <View style={[styles.fill, styles.setup]}>
        <StatusBar style="light" />
        <Text style={styles.title}>Connect to your companion</Text>
        <Text style={styles.text}>
          1. On your PC, run <Text style={styles.b}>phone-test.bat</Text>.{'\n'}
          2. Scan the <Text style={styles.b}>app QR code</Text> with your iPhone Camera. This app opens connected.{'\n\n'}
          Or paste the phone link here:
        </Text>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder="https://….trycloudflare.com/#code=…"
          placeholderTextColor="#8a7a74"
          autoCapitalize="none"
          autoCorrect={false}
          style={styles.input}
        />
        <Pressable onPress={useDraft} style={styles.btn}>
          <Text style={styles.btnText}>Connect</Text>
        </Pressable>
        {failed ? <Text style={styles.err}>{failed}</Text> : null}
        {link && failed ? (
          <Pressable
            onPress={() => {
              setFailed('');
              web.current?.reload();
            }}
            style={[styles.btn, styles.btnAlt]}
          >
            <Text style={styles.btnText}>Try the last link again</Text>
          </Pressable>
        ) : null}
      </View>
    );
  }

  return (
    <View style={styles.fill}>
      <StatusBar style="light" />
      <WebView
        ref={web}
        source={{ uri: link }}
        style={styles.fill}
        // Let her hear you and see your camera without extra prompts inside the page
        // (iOS still asks once for the microphone and camera).
        mediaCapturePermissionGrantType="grant"
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        allowsBackForwardNavigationGestures={false}
        javaScriptEnabled
        domStorageEnabled
        sharedCookiesEnabled
        allowsLinkPreview={false}
        bounces={false}
        contentInsetAdjustmentBehavior="never"
        startInLoadingState
        renderLoading={() => (
          <View style={[styles.fill, styles.center]}>
            <ActivityIndicator color="#fff" />
          </View>
        )}
        onError={() => setFailed('Couldn’t reach your PC. Is phone-test.bat running? The link changes each time it starts; scan the new app QR code.')}
        onHttpError={(e: any) => {
          if (e.nativeEvent.statusCode >= 500 || e.nativeEvent.statusCode === 404 || e.nativeEvent.statusCode === 530)
            setFailed('That link has expired. Run phone-test.bat and scan the new app QR code.');
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: '#1a1210' },
  center: { alignItems: 'center', justifyContent: 'center' },
  setup: { padding: 24, paddingTop: 90, gap: 14 },
  title: { color: '#fff', fontSize: 26, fontWeight: '800' },
  text: { color: '#e9dcd6', fontSize: 16, lineHeight: 23 },
  b: { fontWeight: '800', color: '#fff' },
  input: { backgroundColor: '#2e201c', color: '#fff', borderRadius: 12, padding: 14, fontSize: 15 },
  btn: { backgroundColor: '#A4492F', borderRadius: 26, height: 52, alignItems: 'center', justifyContent: 'center' },
  btnAlt: { backgroundColor: '#3a2a26' },
  btnText: { color: '#fff', fontWeight: '800', fontSize: 16 },
  err: { color: '#ffb4a8', fontSize: 14 },
});
