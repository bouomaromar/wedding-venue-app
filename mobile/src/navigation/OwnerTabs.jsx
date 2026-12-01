import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { Ionicons } from "@expo/vector-icons";
import MyVenuesScreen from "../screens/owner/MyVenuesScreen";
import RequestsScreen from "../screens/owner/RequestsScreen";
import ProfileScreen from "../screens/ProfileScreen";
import { tabScreenOptions } from "./options";

const Tab = createBottomTabNavigator();

// Tab bar for venue owners.
const OwnerTabs = () => (
    <Tab.Navigator screenOptions={tabScreenOptions}>
        <Tab.Screen
            name="MyVenues"
            component={MyVenuesScreen}
            options={{ title: "My Venues", tabBarIcon: icon("business") }}
        />
        <Tab.Screen
            name="Requests"
            component={RequestsScreen}
            // loaded right away (not when first opened), so the badge of new requests shows from the start
            options={{ title: "Requests", tabBarIcon: icon("mail"), lazy: false }}
        />
        <Tab.Screen
            name="Profile"
            component={ProfileScreen}
            options={{ tabBarIcon: icon("person-circle") }}
        />
    </Tab.Navigator>
);

const icon = (name) => ({ color, size, focused }) => (
    <Ionicons name={focused ? name : `${name}-outline`} size={size} color={color} />
);

export default OwnerTabs;
