
import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
} from 'react-native';
import { FlashList } from '@shopify/flash-list';

type Student = {
  id: string;
  name: string;
  email: string;
  department: string;
};

const STUDENTS: Student[] = Array.from(
  { length: 10000 },
  (_, index) => ({
    id: String(index + 1),
    name: `Student ${index + 1}`,
    email: `student${index + 1}@college.com`,
    department:
      index % 3 === 0
        ? 'Computer Science'
        : index % 3 === 1
        ? 'Information Technology'
        : 'Electronics',
  })
);

export default function FlashListDemo() {
  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      <View style={styles.header}>
        <Text style={styles.title}>
          FlashList Performance POC
        </Text>

        <Text style={styles.subtitle}>
          Rendering 10,000 Students
        </Text>
      </View>

      <FlashList
        data={STUDENTS}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Text style={styles.name}>
              {item.name}
            </Text>

            <Text style={styles.email}>
              {item.email}
            </Text>

            <Text style={styles.department}>
              {item.department}
            </Text>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F1F5F9',
  },
  header: {
    backgroundColor: '#172554',
    padding: 20,
  },
  title: {
    fontSize: 21,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  subtitle: {
    fontSize: 14,
    color: '#BFDBFE',
    marginTop: 6,
  },
  card: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 12,
    marginTop: 10,
    padding: 16,
    borderRadius: 10,
  },
  name: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#172554',
  },
  email: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 5,
  },
  department: {
    fontSize: 14,
    color: '#2563EB',
    marginTop: 8,
  },
});
