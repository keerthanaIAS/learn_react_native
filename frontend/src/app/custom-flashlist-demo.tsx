
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

import CustomFlashList from './components/CustomFlashList';
import StudentRow, {
  Student,
} from './components/StudentRow';


const students: Student[] = Array.from(
  { length: 10000 },
  (_, index) => ({
    id: String(index + 1),
    name: `Student ${index + 1}`,
    department: ['CSE', 'ECE', 'IT', 'EEE'][
      index % 4
    ],
    mark: 60 + (index % 41),

    description:
      index % 3 === 0
        ? 'This student is enrolled in multiple technical courses and participates in college projects.'
        : index % 3 === 1
        ? 'Participates in sports and extracurricular activities.'
        : undefined,
  })
);

export default function CustomFlashListDemo() {
  return (
    <View style={styles.container}>
      <Text style={styles.header}>
        Our Custom FlashList
      </Text>

      <Text style={styles.subtitle}>
        Total Students: {students.length}
      </Text>

      <CustomFlashList
        data={students}
        keyExtractor={(item) => item.id}
        renderItem={(item) => (
          <StudentRow student={item} />
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  header: {
    fontSize: 22,
    fontWeight: 'bold',
    padding: 16,
  },
  subtitle: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    color: '#666',
  },
});
