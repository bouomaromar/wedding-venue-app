import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { Ionicons } from "@expo/vector-icons";
import ExploreScreen from "../screens/venues/ExploreScreen";
import FavoritesScreen from "../screens/favorites/FavoritesScreen";
import MyBookingsScreen from "../screens/bookings/MyBookingsScreen";
import ProfileScreen from "../screens/ProfileScreen";
import { tabScreenOptions } from "./options";

const Tab = createBottomTabNavigator();

// Tab bar for couples.
const CoupleTabs = () => (
    <Tab.Navigator screenOptions={tabScreenOptions}>
        <Tab.Screen
            name="Explore"
            component={ExploreScreen}
            options={{ tabBarIcon: icon("search") }}
        />
        <Tab.Screen
            name="Favorites"
            component={FavoritesScreen}
            options={{ tabBarIcon: icon("heart") }}
        />
        <Tab.Screen
            name="Bookings"
            component={MyBookingsScreen}
            options={{ title: "Bookings", tabBarIcon: icon("calendar") }}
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

export default CoupleTabs;
