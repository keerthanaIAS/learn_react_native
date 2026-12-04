import React, { useState } from 'react';
import {
    View,
    Text,
    Pressable,
    Image,
    StyleSheet,
    Alert,
    ScrollView,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import * as FileSystemLegacy from 'expo-file-system/legacy';
import { File } from 'expo-file-system';

// Helper: get file size in bytes, works on old and new SDKs
async function getFileSize(uri: string): Promise<number> {
    try {
        const file = new File(uri);
        if (file.exists) {
            return file.size ?? 0;
        }
        return 0;
    } catch {
        // Fallback for SDKs that don't support the File class yet
        try {
            const info = await FileSystemLegacy.getInfoAsync(uri);
            return info.exists ? info.size ?? 0 : 0;
        } catch {
            return 0;
        }
    }
}

export default function CompressionDemo() {
    const [original, setOriginal] = useState<any>(null);
    const [compressed, setCompressed] = useState<any>(null);
    const [loading, setLoading] = useState(false);
    const [compressedSize, setCompressedSize] = useState(0);

    const compressImage = async () => {
        if (!original?.uri) return;

        try {
            setLoading(true);

            const result = await ImageManipulator.manipulateAsync(
                original.uri,
                [{ resize: { width: 1000 } }],
                {
                    compress: 0.5,
                    format: ImageManipulator.SaveFormat.JPEG,
                }
            );

            const size = await getFileSize(result.uri);

            setCompressed(result);
            setCompressedSize(size);
        } catch (error: any) {
            console.log('Compression error:', JSON.stringify(error, null, 2));
            console.log('Compression error message:', error?.message);
            console.log('Compression error stack:', error?.stack);
            Alert.alert(
                'Error',
                error?.message ?? 'Image compression failed'
            );
        } finally {
            setLoading(false);
        }
    };

    const formatSize = (bytes: number) => {
        if (!bytes || bytes <= 0) return '0 KB';
        return `${(bytes / 1024).toFixed(2)} KB`;
    };

    const pickImage = async () => {
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            quality: 1,
        });

        if (result.canceled) return;

        const asset = result.assets[0];

        // fileSize is not always populated by the picker (especially on Android),
        // so fall back to reading it from the file system.
        let size = asset.fileSize ?? 0;
        if (!size) {
            size = await getFileSize(asset.uri);
        }

        setOriginal({ ...asset, fileSize: size });
        setCompressed(null);
        setCompressedSize(0);
    };

    const originalSize = original?.fileSize ?? 0;

    const savedPercentage =
        originalSize > 0 && compressedSize > 0
            ? ((originalSize - compressedSize) / originalSize) * 100
            : 0;

    return (
        <ScrollView contentContainerStyle={styles.container}>
            <Text style={styles.title}>Image Compression</Text>

            <Pressable style={styles.button} onPress={pickImage}>
                <Text style={styles.buttonText}>Select Image</Text>
            </Pressable>

            {original && (
                <View style={styles.card}>
                    <Text style={styles.heading}>Original Image</Text>
                    <Image source={{ uri: original.uri }} style={styles.image} />
                    <Text>Size: {formatSize(originalSize)}</Text>
                </View>
            )}

            {original && (
                <Pressable
                    style={styles.button}
                    onPress={compressImage}
                    disabled={loading}
                >
                    <Text style={styles.buttonText}>
                        {loading ? 'Compressing...' : 'Compress Image'}
                    </Text>
                </Pressable>
            )}

            {compressed && (
                <View style={styles.card}>
                    <Text style={styles.heading}>Compressed Image</Text>
                    <Image
                        source={{ uri: compressed.uri }}
                        style={styles.image}
                    />
                    <Text>Size: {formatSize(compressedSize)}</Text>
                    <Text>Saved: {savedPercentage.toFixed(2)}%</Text>
                </View>
            )}
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: {
        padding: 20,
        gap: 15,
    },
    title: {
        fontSize: 24,
        fontWeight: 'bold',
    },
    heading: {
        fontSize: 18,
        fontWeight: '600',
    },
    button: {
        backgroundColor: '#2563eb',
        padding: 15,
        borderRadius: 8,
        alignItems: 'center',
    },
    buttonText: {
        color: '#fff',
        fontWeight: '600',
    },
    card: {
        padding: 15,
        borderWidth: 1,
        borderColor: '#ccc',
        borderRadius: 10,
        gap: 10,
    },
    image: {
        width: '100%',
        height: 220,
        resizeMode: 'contain',
    },
});