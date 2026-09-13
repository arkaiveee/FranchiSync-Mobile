import { useEffect } from "react";
import { View, Text, StyleSheet, Image } from "react-native";

export default function ApplicationSent({ navigation }) {
  useEffect(() => {
    const t = setTimeout(() => {
      navigation.reset({
        index: 0,
        routes: [{ name: "Login" }],
      });
    }, 5000);

    return () => clearTimeout(t);
  }, [navigation]);

  return (
    <View style={styles.container}>
      {/* optional logo */}
      <Image
        source={require("../assets/iFranchise_logo.png")}
        style={styles.logo}
        resizeMode="contain"
      />

      <View style={styles.card}>
        <Text style={styles.title}>Application Sent 🎉</Text>
        <Text style={styles.msg}>
          Your application has been sent. We will get back to you to notify you
          the status of your application.
        </Text>

        <Text style={styles.sub}>Redirecting to login in 5 seconds…</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#eef7f1",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  logo: { width: 220, height: 80, marginBottom: 20 },
  card: {
    width: "100%",
    maxWidth: 420,
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 22,
    elevation: 6,
    alignItems: "center",
  },
  title: { fontSize: 22, fontWeight: "bold", color: "#2e7d32", marginBottom: 10, textAlign: "center" },
  msg: { fontSize: 15, textAlign: "center", color: "#444", marginBottom: 12, lineHeight: 20 },
  sub: { fontSize: 13, color: "#777", fontStyle: "italic" },
});
