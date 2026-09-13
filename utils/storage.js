import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import AsyncStorage from "@react-native-async-storage/async-storage";

export const setItem = async (key, value) => {
  console.log(`setItem called: key=${key}, value=${value}, type=${typeof value}`);
  await AsyncStorage.setItem(String(key), String(value ?? ""));
};

export const getItem = async (key) => {
  return await AsyncStorage.getItem(key);
};

export const removeItem = async (key) => {
  await AsyncStorage.removeItem(key);
};

export const clearStorage = async () => {
  await AsyncStorage.clear();
};

