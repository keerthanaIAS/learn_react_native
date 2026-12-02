
import React, { useState } from 'react';
import {
  View,
  Text,
  Pressable,
  Image,
  ScrollView,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { CameraView } from 'expo-camera';

export default function DocumentScanner() {
  const [pages, setPages] = useState<string[]>([]);
  const [pdfUri, setPdfUri] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const scanDocument = async () => {
    try {
      setLoading(true);

      const result = await CameraView.scanDocumentAsync({
        requestPdf: true,
      });

      if (!result) {
        Alert.alert('Scanner', 'Scanning cancelled or unavailable');
        return;
      }

      setPages(result.pages);
      setPdfUri(result.pdfUri ?? null);

      console.log('Scanned pages:', result.pages);
      console.log('PDF:', result.pdfUri);

    } catch (error) {
      console.log('Document scanning error:', error);
      Alert.alert('Error', 'Unable to scan document');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Document Scanner</Text>

      <Text style={styles.subtitle}>
        Scan PAN cards, Aadhaar cards, receipts and documents.
      </Text>

      <Pressable
        style={styles.scanButton}
        onPress={scanDocument}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.buttonText}>Scan Document</Text>
        )}
      </Pressable>

      {pages.length > 0 && (
        <>
          <Text style={styles.sectionTitle}>
            Scanned Pages ({pages.length})
          </Text>

          {pages.map((uri, index) => (
            <View key={`${uri}-${index}`} style={styles.page}>
              <Text style={styles.pageTitle}>
                Page {index + 1}
              </Text>

              <Image
                source={{ uri }}
                style={styles.image}
                resizeMode="contain"
              />
            </View>
          ))}

          {pdfUri && (
            <Text style={styles.success}>
              PDF generated successfully
            </Text>
          )}

          <Pressable
            style={styles.scanButton}
            onPress={() => {
              setPages([]);
              setPdfUri(null);
            }}
          >
            <Text style={styles.buttonText}>Clear Scan</Text>
          </Pressable>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: 20,
    backgroundColor: '#f5f6fa',
  },
  title: {
    fontSize: 25,
    fontWeight: 'bold',
    color: '#172554',
  },
  subtitle: {
    marginTop: 10,
    color: '#64748b',
    fontSize: 15,
  },
  scanButton: {
    backgroundColor: '#2563eb',
    padding: 16,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 25,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: 'bold',
    marginTop: 30,
  },
  page: {
    backgroundColor: '#fff',
    padding: 12,
    marginTop: 15,
    borderRadius: 10,
  },
  pageTitle: {
    fontWeight: 'bold',
    marginBottom: 10,
  },
  image: {
    width: '100%',
    height: 400,
  },
  success: {
    color: 'green',
    marginTop: 15,
    fontWeight: 'bold',
  },
});
