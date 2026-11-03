import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { Ionicons } from "@expo/vector-icons";
import AdminReviewScreen from "../screens/admin/AdminReviewScreen";
import ExploreScreen from "../screens/venues/ExploreScreen";
import ProfileScreen from "../screens/ProfileScreen";
import { tabScreenOptions } from "./options";

const Tab = createBottomTabNavigator();

// Tab bar for admins: the review queue first, then browsing as couples see it.
const AdminTabs = () => (
    <Tab.Navigator screenOptions={tabScreenOptions}>
        <Tab.Screen
            name="Review"
            component={AdminReviewScreen}
            options={{ title: "Review venues", tabBarLabel: "Review", tabBarIcon: icon("shield-checkmark") }}
        />
        <Tab.Screen
            name="Explore"
            component={ExploreScreen}
            options={{ title: "Live venues", tabBarLabel: "Explore", tabBarIcon: icon("search") }}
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

export default AdminTabs;
