
import React, { useState } from 'react';
import {
    View,
    Text,
    TextInput,
    Pressable,
    ScrollView,
    StyleSheet,
    Alert,
    ActivityIndicator,
} from 'react-native';

import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';

// Requirement	              Package
// ------------             -----------------
// Create PDF	             expo-print
// Share PDF	             expo-sharing
// Save files	             expo-file-system
// Create Word .docx	         docx
// Pick existing documents	  expo-document-picker

import {
    Document,
    Paragraph,
    TextRun,
    HeadingLevel,
    Table,
    TableRow,
    TableCell,
    WidthType,
    Packer,
} from 'docx';

export default function DocumentCreator() {
    const [title, setTitle] = useState('My Document');
    const [content, setContent] = useState(
        'Enter your document content here.\n\nYou can write multiple paragraphs.'
    );
    const [tableText, setTableText] = useState(
        'Item | Amount\nProduct A | 500\nProduct B | 750'
    );

    const [isBold, setIsBold] = useState(false);
    const [isItalic, setIsItalic] = useState(false);
    const [isHeading, setIsHeading] = useState(false);
    const [loading, setLoading] = useState(false);

    const escapeHtml = (value: string) =>
        value.replace(/[&<>"']/g, (char) => {
            const entities: Record<string, string> = {
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#39;',
            };
            return entities[char];
        });

    const getTableRows = () =>
        tableText
            .split('\n')
            .filter((line) => line.trim())
            .map((line) => line.split('|').map((cell) => cell.trim()));

    const buildHtml = () => {
        const paragraphs = content
            .split('\n')
            .map(
                (line) =>
                    `<p>${escapeHtml(line) || '&nbsp;'}</p>`
            )
            .join('');

        const rows = getTableRows();

        const tableHtml = rows.length
            ? `<table>
          ${rows
                .map(
                    (row, index) =>
                        `<tr>${row
                            .map((cell) =>
                                index === 0
                                    ? `<th>${escapeHtml(cell)}</th>`
                                    : `<td>${escapeHtml(cell)}</td>`
                            )
                            .join('')}</tr>`
                )
                .join('')}
        </table>`
            : '';

        return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <style>
          body {
            font-family: Arial, sans-serif;
            padding: 35px;
            color: #222;
          }
          h1 {
            font-size: 26px;
            border-bottom: 2px solid #2563eb;
            padding-bottom: 12px;
          }
          p {
            font-size: 14px;
            line-height: 1.7;
            white-space: pre-wrap;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 20px;
          }
          td, th {
            border: 1px solid #aaa;
            padding: 10px;
            text-align: left;
          }
          th {
            background: #e8eefc;
          }
        </style>
      </head>
      <body>
        <h1>${escapeHtml(title)}</h1>
        ${paragraphs}
        ${tableHtml}
      </body>
      </html>
    `;
    };


    const exportPDF = async () => {
        try {
            setLoading(true);

            // Generate PDF and get its Base64 data
            const result = await Print.printToFileAsync({
                html: buildHtml(),
                base64: true,
            });

            if (!result.base64) {
                throw new Error('PDF Base64 data was not generated');
            }

            // Write a new PDF into our app's own cache directory
            const fileName = `document-${Date.now()}.pdf`;
            const fileUri = FileSystem.cacheDirectory + fileName;

            await FileSystem.writeAsStringAsync(
                fileUri,
                result.base64,
                {
                    encoding: FileSystem.EncodingType.Base64,
                }
            );

            console.log('New PDF saved:', fileUri);

            // Share the newly created file
            const canShare = await Sharing.isAvailableAsync();

            if (!canShare) {
                Alert.alert('PDF created', 'Sharing is unavailable');
                return;
            }

            await Sharing.shareAsync(fileUri, {
                mimeType: 'application/pdf',
                dialogTitle: 'Share PDF document',
                UTI: 'com.adobe.pdf',
            });

        } catch (error) {
            console.log('PDF export error:', error);
            Alert.alert('Error', 'Unable to create or share PDF');
        } finally {
            setLoading(false);
        }
    };

    const exportWord = async () => {
        try {
            setLoading(true);

            const bodyParagraphs = content.split('\n').map((line) => {
                if (line.startsWith('# ')) {
                    return new Paragraph({
                        text: line.substring(2),
                        heading: HeadingLevel.HEADING_1,
                    });
                }

                return new Paragraph({
                    children: [
                        new TextRun({
                            text: line,
                            bold: isBold,
                            italics: isItalic,
                        }),
                    ],
                    spacing: { after: 180 },
                });
            });

            const rows = getTableRows();

            const wordTable = rows.length
                ? new Table({
                    width: {
                        size: 100,
                        type: WidthType.PERCENTAGE,
                    },
                    rows: rows.map(
                        (row, rowIndex) =>
                            new TableRow({
                                children: row.map(
                                    (cell) =>
                                        new TableCell({
                                            children: [
                                                new Paragraph({
                                                    children: [
                                                        new TextRun({
                                                            text: cell,
                                                            bold: rowIndex === 0,
                                                        }),
                                                    ],
                                                }),
                                            ],
                                        })
                                ),
                            })
                    ),
                })
                : null;

            const document = new Document({
                sections: [
                    {
                        children: [
                            new Paragraph({
                                text: title,
                                heading: HeadingLevel.TITLE,
                            }),
                            ...bodyParagraphs,
                            ...(wordTable ? [wordTable] : []),
                        ],
                    },
                ],
            });

            const base64 = await Packer.toBase64String(document);

            const fileName =
                `document-${Date.now()}.docx`;

            const fileUri =
                FileSystem.cacheDirectory + fileName;

            await FileSystem.writeAsStringAsync(
                fileUri,
                base64,
                {
                    encoding: FileSystem.EncodingType.Base64,
                }
            );

            const canShare = await Sharing.isAvailableAsync();

            if (canShare) {
                await Sharing.shareAsync(fileUri, {
                    mimeType:
                        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                    dialogTitle: 'Share Word document',
                });
            } else {
                Alert.alert('Word file created', fileUri);
            }
        } catch (error) {
            console.log('Word export error:', error);
            Alert.alert('Error', 'Unable to create Word document');
        } finally {
            setLoading(false);
        }
    };

    const resetDocument = () => {
        setTitle('My Document');
        setContent('');
        setTableText('');
        setIsBold(false);
        setIsItalic(false);
        setIsHeading(false);
    };

    return (
        <ScrollView
            style={styles.screen}
            contentContainerStyle={styles.container}
            keyboardShouldPersistTaps="handled"
        >
            <Text style={styles.title}>Document Creator</Text>
            <Text style={styles.subtitle}>
                Create documents and export them as PDF or Word.
            </Text>

            <Text style={styles.label}>Document title</Text>
            <TextInput
                style={styles.titleInput}
                value={title}
                onChangeText={setTitle}
                placeholder="Enter document title"
            />

            <Text style={styles.label}>Formatting</Text>
            <View style={styles.toolbar}>
                <Pressable
                    style={[styles.tool, isBold && styles.activeTool]}
                    onPress={() => setIsBold(!isBold)}
                >
                    <Text style={styles.boldText}>B</Text>
                </Pressable>

                <Pressable
                    style={[styles.tool, isItalic && styles.activeTool]}
                    onPress={() => setIsItalic(!isItalic)}
                >
                    <Text style={styles.italicText}>I</Text>
                </Pressable>

                <Pressable
                    style={[styles.tool, isHeading && styles.activeTool]}
                    onPress={() => setIsHeading(!isHeading)}
                >
                    <Text style={styles.toolText}>H1</Text>
                </Pressable>
            </View>

            <Text style={styles.label}>Document content</Text>
            <TextInput
                style={[
                    styles.editor,
                    isBold && { fontWeight: 'bold' },
                    isItalic && { fontStyle: 'italic' },
                    isHeading && { fontSize: 21 },
                ]}
                value={content}
                onChangeText={setContent}
                multiline
                textAlignVertical="top"
                placeholder="Write your document here..."
            />

            <Text style={styles.label}>Table editor</Text>
            <Text style={styles.hint}>
                Enter one row per line. Separate columns using |
            </Text>

            <TextInput
                style={styles.tableInput}
                value={tableText}
                onChangeText={setTableText}
                multiline
                textAlignVertical="top"
                placeholder={'Item | Amount\nProduct A | 500'}
            />

            <Text style={styles.label}>Export document</Text>

            <Pressable
                style={styles.pdfButton}
                onPress={exportPDF}
                disabled={loading || !title.trim()}
            >
                {loading ? (
                    <ActivityIndicator color="#fff" />
                ) : (
                    <Text style={styles.buttonText}>
                        Export as PDF
                    </Text>
                )}
            </Pressable>

            <Pressable
                style={styles.wordButton}
                onPress={exportWord}
                disabled={loading || !title.trim()}
            >
                <Text style={styles.buttonText}>
                    Export as Word (.docx)
                </Text>
            </Pressable>

            <Pressable
                style={styles.resetButton}
                onPress={resetDocument}
                disabled={loading}
            >
                <Text style={styles.resetText}>New Document / Clear</Text>
            </Pressable>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    screen: {
        flex: 1,
        backgroundColor: '#f1f5f9',
    },
    container: {
        padding: 20,
        paddingBottom: 50,
    },
    title: {
        fontSize: 27,
        fontWeight: 'bold',
        color: '#172554',
    },
    subtitle: {
        fontSize: 14,
        color: '#64748b',
        marginTop: 6,
        marginBottom: 25,
    },
    label: {
        fontSize: 16,
        fontWeight: 'bold',
        marginTop: 18,
        marginBottom: 8,
        color: '#1e293b',
    },
    hint: {
        fontSize: 12,
        color: '#64748b',
        marginBottom: 8,
    },
    titleInput: {
        backgroundColor: '#fff',
        borderWidth: 1,
        borderColor: '#cbd5e1',
        borderRadius: 9,
        padding: 13,
        fontSize: 17,
    },
    toolbar: {
        flexDirection: 'row',
        gap: 10,
    },
    tool: {
        width: 44,
        height: 42,
        backgroundColor: '#fff',
        borderRadius: 8,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: '#cbd5e1',
    },
    activeTool: {
        backgroundColor: '#dbeafe',
        borderColor: '#2563eb',
    },
    boldText: {
        fontWeight: 'bold',
        fontSize: 19,
    },
    italicText: {
        fontStyle: 'italic',
        fontSize: 19,
    },
    toolText: {
        fontWeight: 'bold',
    },
    editor: {
        backgroundColor: '#fff',
        borderWidth: 1,
        borderColor: '#cbd5e1',
        borderRadius: 9,
        padding: 14,
        minHeight: 230,
        fontSize: 16,
        lineHeight: 25,
    },
    tableInput: {
        backgroundColor: '#fff',
        borderWidth: 1,
        borderColor: '#cbd5e1',
        borderRadius: 9,
        padding: 14,
        minHeight: 120,
        fontSize: 14,
    },
    pdfButton: {
        backgroundColor: '#dc2626',
        padding: 16,
        borderRadius: 9,
        alignItems: 'center',
        marginTop: 8,
    },
    wordButton: {
        backgroundColor: '#2563eb',
        padding: 16,
        borderRadius: 9,
        alignItems: 'center',
        marginTop: 12,
    },
    buttonText: {
        color: '#fff',
        fontWeight: 'bold',
        fontSize: 15,
    },
    resetButton: {
        padding: 15,
        alignItems: 'center',
        marginTop: 8,
    },
    resetText: {
        color: '#dc2626',
        fontWeight: '600',
    },
});
