
import React, { useState } from "react";
import {
  View,
  Text,
  Button,
  StyleSheet,
  ScrollView,
} from "react-native";

const API_URL =
  "https://steersman-proven-vacancy.ngrok-free.dev/api/health";

export default function HomeScreen() {
  const [apiResult, setApiResult] = useState("Not tested");
  const [loading, setLoading] = useState(false);

  const testAPI = async () => {
    setLoading(true);
    setApiResult("Testing HTTPS connection...");

    try {
      const response = await fetch(API_URL);
      const data = await response.text();

      console.log("API status:", response.status);
      console.log("API response:", data);

      setApiResult(
        `SUCCESS\nHTTP ${response.status}\n${data}`
      );
    } catch (error: any) {
      console.error("HTTPS request failed:", error);
      setApiResult(`FAILED\n${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>SSL Pinning POC</Text>

      <Text style={styles.heading}>Android Native SSL Pinning</Text>
      <Text>
        Using Android Network Security Configuration
      </Text>

      <View style={styles.button}>
        <Button
          title="Test HTTPS API"
          onPress={testAPI}
          disabled={loading}
        />
      </View>

      <Text style={styles.heading}>API Result</Text>
      <Text selectable>{apiResult}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 24,
  },
  title: {
    fontSize: 26,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 30,
  },
  heading: {
    fontSize: 18,
    fontWeight: "bold",
    marginTop: 20,
    marginBottom: 8,
  },
  button: {
    marginTop: 20,
  },
});
