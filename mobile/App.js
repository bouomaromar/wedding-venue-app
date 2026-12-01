import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import AuthProvider from "./src/store/AuthProvider";
import FavoritesProvider from "./src/store/FavoritesProvider";
import RootNavigator from "./src/navigation/RootNavigator";

export default function App() {
    return (
        <SafeAreaProvider>
            <AuthProvider>
                <FavoritesProvider>
                    <RootNavigator />
                    <StatusBar style="dark" />
                </FavoritesProvider>
            </AuthProvider>
        </SafeAreaProvider>
    );
}
