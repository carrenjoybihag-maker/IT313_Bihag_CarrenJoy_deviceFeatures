import React, { useEffect, useState } from "react";
import {
  Alert, Image, Linking, Platform, SafeAreaView, ScrollView,
  StyleSheet, Text, TextInput, TouchableOpacity, View
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import * as Notifications from "expo-notifications";
import { StatusBar } from "expo-status-bar";

type CampusEvent = {
  id: string;
  title: string;
  venue: string;
  coords: { lat: number; lng: number };
};

const events: CampusEvent[] = [
  { id: "e1", title: "Tech Talk: Intro to AI", venue: "ICT Auditorium", coords: { lat: 8.4542, lng: 124.6319 } },
  { id: "e2", title: "Career Fair", venue: "Gymnasium", coords: { lat: 8.4551, lng: 124.6307 } }
];

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true
  })
});

const PHOTO_KEY = "campus-connect-profile-photo";

function distanceM(lat1: number, lon1: number, lat2: number, lon2: number) {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const earthRadius = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * earthRadius * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

async function ensureLocationPermission(): Promise<boolean> {
  const current = await Location.getForegroundPermissionsAsync();
  if (current.granted) return true;

  if (!current.canAskAgain) {
    Alert.alert(
      "Location permission blocked",
      "Location is needed only to verify that you are near the event. You can enable it in Settings.",
      [{ text: "Not now", style: "cancel" }, { text: "Open Settings", onPress: () => Linking.openSettings() }]
    );
    return false;
  }

  const result = await Location.requestForegroundPermissionsAsync();
  if (result.granted) return true;

  Alert.alert(
    "Location permission denied",
    "Check-in needs your location to confirm that you are at the venue. You can still view events and use your profile.",
    result.canAskAgain
      ? [{ text: "OK" }]
      : [{ text: "Cancel", style: "cancel" }, { text: "Open Settings", onPress: () => Linking.openSettings() }]
  );
  return false;
}

async function getPosition() {
  return Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
}

async function remindMe(title: string, seconds: number, eventId: string) {
  const permission = await Notifications.getPermissionsAsync();
  let granted = permission.granted;
  if (!granted && permission.canAskAgain) {
    const requested = await Notifications.requestPermissionsAsync();
    granted = requested.granted;
  }
  if (!granted) {
    Alert.alert("Notifications unavailable", "Allow notifications in Settings to receive event reminders.");
    return null;
  }

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("event-reminders", {
      name: "Event reminders",
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#25205f"
    });
  }

  return Notifications.scheduleNotificationAsync({
    content: { title: "Campus Connect reminder", body: `Your event "${title}" is coming up.`, data: { eventId } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds, channelId: "event-reminders" }
  });
}

export default function App() {
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<CampusEvent | null>(null);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [reminderId, setReminderId] = useState<string | null>(null);
  const [seconds, setSeconds] = useState("5");

  useEffect(() => {
    AsyncStorage.getItem(PHOTO_KEY).then(setPhotoUri).catch(() => {});
  }, []);

  useEffect(() => {
    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      const eventId = response.notification.request.content.data?.eventId;
      const event = events.find((item) => item.id === eventId);
      if (event) {
        setSelectedEvent(event);
        setStatus("Opened from your reminder.");
      }
    });
    return () => subscription.remove();
  }, []);

  const savePhoto = async (uri: string) => {
    setPhotoUri(uri);
    await AsyncStorage.setItem(PHOTO_KEY, uri);
  };

  const choosePhoto = async () => {
    Alert.alert("Choose a profile photo", "Campus Connect will open your photo library so you can select a picture.", [
      { text: "Cancel", style: "cancel" },
      { text: "Continue", onPress: async () => {
        try {
          const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 0.8
          });
          if (!result.canceled && result.assets[0]?.uri) await savePhoto(result.assets[0].uri);
        } catch { Alert.alert("Photo unavailable", "The photo library could not be opened."); }
      }}
    ]);
  };

  const takePhoto = async () => {
    Alert.alert("Camera permission", "The camera is used only when you take a new profile picture.", [
      { text: "Cancel", style: "cancel" },
      { text: "Continue", onPress: async () => {
        try {
          const permission = await ImagePicker.requestCameraPermissionsAsync();
          if (!permission.granted) {
            Alert.alert("Camera permission denied", "Allow camera access to take a profile picture.", [
              { text: "OK" },
              ...(!permission.canAskAgain ? [{ text: "Open Settings", onPress: () => Linking.openSettings() }] : [])
            ]);
            return;
          }
          const result = await ImagePicker.launchCameraAsync({ allowsEditing: true, aspect: [1, 1], quality: 0.8 });
          if (!result.canceled && result.assets[0]?.uri) await savePhoto(result.assets[0].uri);
        } catch { Alert.alert("Camera unavailable", "The camera could not be opened on this device."); }
      }}
    ]);
  };

  const checkIn = async () => {
    if (!selectedEvent || busy) return;
    setBusy(true);
    setStatus("Locating...");
    try {
      const allowed = await ensureLocationPermission();
      if (!allowed) { setStatus("Location permission denied"); return; }
      const position = await getPosition();
      const meters = Math.round(distanceM(
        position.coords.latitude, position.coords.longitude,
        selectedEvent.coords.lat, selectedEvent.coords.lng
      ));
      if (meters <= 200) setStatus(`You are ${meters} m from the venue - checked in!`);
      else setStatus(`Too far: ${meters.toLocaleString()} m from the venue`);
    } catch {
      setStatus("Location unavailable. Please check your device location and try again.");
    } finally { setBusy(false); }
  };

  const setReminder = async () => {
    if (!selectedEvent) return;
    const parsed = Number(seconds);
    if (!Number.isFinite(parsed) || parsed < 1 || parsed > 60) {
      Alert.alert("Invalid time", "Enter a number of seconds from 1 to 60 for testing.");
      return;
    }
    try {
      const id = await remindMe(selectedEvent.title, parsed, selectedEvent.id);
      if (id) { setReminderId(id); Alert.alert("Reminder set", `A reminder will appear in ${parsed} seconds.`); }
    } catch { Alert.alert("Reminder error", "The reminder could not be scheduled."); }
  };

  const cancelReminder = async () => {
    if (!reminderId) return;
    await Notifications.cancelScheduledNotificationAsync(reminderId);
    setReminderId(null);
    Alert.alert("Reminder cancelled", "Your event reminder has been cancelled.");
  };

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="light" />
      <View style={styles.header}><Text style={styles.headerText}>Campus Connect</Text></View>
      <ScrollView contentContainerStyle={styles.content}>
        {selectedEvent ? (
          <>
            <TouchableOpacity onPress={() => { setSelectedEvent(null); setStatus(""); }}><Text style={styles.back}>‹ Back to Events</Text></TouchableOpacity>
            <Text style={styles.heading}>Event Details</Text>
            <View style={styles.card}>
              <Text style={styles.eventTitle}>{selectedEvent.title}</Text>
              <Text style={styles.muted}>{selectedEvent.venue}</Text>
              <TouchableOpacity style={styles.primary} onPress={checkIn} disabled={busy}>
                <Text style={styles.buttonText}>{busy ? "Checking..." : "Check In"}</Text>
              </TouchableOpacity>
              {!!status && <Text style={[styles.status, status.includes("checked in") ? styles.success : status.includes("Too far") || status.includes("denied") ? styles.warning : null]}>{status}</Text>}
              <Text style={styles.label}>Reminder delay (seconds, for testing)</Text>
              <TextInput style={styles.input} keyboardType="number-pad" value={seconds} onChangeText={setSeconds} />
              <TouchableOpacity style={styles.remind} onPress={setReminder}><Text style={styles.buttonText}>Remind Me</Text></TouchableOpacity>
              {reminderId && <TouchableOpacity style={styles.outline} onPress={cancelReminder}><Text style={styles.outlineText}>Cancel reminder</Text></TouchableOpacity>}
            </View>
          </>
        ) : (
          <>
            <Text style={styles.heading}>Profile</Text>
            <View style={styles.card}>
              {photoUri ? <Image source={{ uri: photoUri }} style={styles.avatar} /> :
                <View style={styles.avatarFallback}><Text style={styles.initials}>FO</Text></View>}
              <Text style={styles.name}>Francismie Ontario</Text>
              <TouchableOpacity style={styles.primary} onPress={choosePhoto}><Text style={styles.buttonText}>Choose Photo</Text></TouchableOpacity>
              <TouchableOpacity style={styles.outline} onPress={takePhoto}><Text style={styles.outlineText}>Take Photo</Text></TouchableOpacity>
            </View>
            <Text style={styles.heading}>Campus Events</Text>
            {events.map((event) => (
              <View style={styles.eventCard} key={event.id}>
                <Text style={styles.eventTitle}>{event.title}</Text>
                <Text style={styles.muted}>{event.venue}</Text>
                <TouchableOpacity style={styles.primary} onPress={() => { setSelectedEvent(event); setStatus(""); setReminderId(null); }}>
                  <Text style={styles.buttonText}>Details</Text>
                </TouchableOpacity>
              </View>
            ))}
            <Text style={styles.note}>Location is requested only when you press Check In. You can still use the app if you decline a permission.</Text>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#f4f4f8" },
  header: { backgroundColor: "#211d59", padding: 18 },
  headerText: { color: "white", fontSize: 20, fontWeight: "bold" },
  content: { padding: 18, gap: 14 },
  heading: { fontSize: 23, fontWeight: "bold", color: "#211d59", marginTop: 8 },
  card: { backgroundColor: "white", padding: 18, borderRadius: 14, alignItems: "center", gap: 12, elevation: 2 },
  avatar: { width: 126, height: 126, borderRadius: 63 },
  avatarFallback: { width: 126, height: 126, borderRadius: 63, backgroundColor: "#dedcf2", alignItems: "center", justifyContent: "center" },
  initials: { fontSize: 34, color: "#211d59", fontWeight: "bold" },
  name: { fontSize: 18, fontWeight: "600", color: "#222" },
  primary: { backgroundColor: "#211d59", padding: 14, borderRadius: 9, width: "100%", alignItems: "center", marginTop: 4 },
  buttonText: { color: "white", fontWeight: "600" },
  outline: { borderWidth: 1.5, borderColor: "#211d59", padding: 13, borderRadius: 9, width: "100%", alignItems: "center" },
  outlineText: { color: "#211d59", fontWeight: "600" },
  eventCard: { backgroundColor: "white", padding: 16, borderRadius: 12, gap: 8 },
  eventTitle: { fontSize: 17, fontWeight: "bold", color: "#25233a" },
  muted: { color: "#666" },
  status: { width: "100%", padding: 12, borderRadius: 8, backgroundColor: "#e9e7f5", color: "#25205f", overflow: "hidden" },
  success: { backgroundColor: "#d9f3e3", color: "#126337" },
  warning: { backgroundColor: "#ffe4e4", color: "#9e2020" },
  label: { alignSelf: "flex-start", color: "#444", marginTop: 6 },
  input: { borderWidth: 1, borderColor: "#ccc", borderRadius: 8, width: "100%", padding: 10, color: "#222" },
  remind: { backgroundColor: "#f4ad19", padding: 14, borderRadius: 9, width: "100%", alignItems: "center" },
  back: { color: "#211d59", fontWeight: "600", fontSize: 16 },
  note: { color: "#666", lineHeight: 20, marginTop: 8 }
});
