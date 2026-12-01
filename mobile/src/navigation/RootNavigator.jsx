import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import LoginScreen from "../screens/auth/LoginScreen";
import RegisterScreen from "../screens/auth/RegisterScreen";
import VerifyEmailScreen from "../screens/auth/VerifyEmailScreen";
import ExploreScreen from "../screens/venues/ExploreScreen";
import VenueDetailsScreen from "../screens/venues/VenueDetailsScreen";
import VenueFormScreen from "../screens/owner/VenueFormScreen";
import VenuePhotosScreen from "../screens/owner/VenuePhotosScreen";
import VenueTourEditScreen from "../screens/owner/VenueTourEditScreen";
import VenueTourArrowsScreen from "../screens/owner/VenueTourArrowsScreen";
import VenueTourScreen from "../screens/venues/VenueTourScreen";
import BookingRequestScreen from "../screens/bookings/BookingRequestScreen";
import ReviewFormScreen from "../screens/reviews/ReviewFormScreen";
import VenueReviewsScreen from "../screens/reviews/VenueReviewsScreen";
import LoadingView from "../components/LoadingView";
import CoupleTabs from "./CoupleTabs";
import OwnerTabs from "./OwnerTabs";
import AdminTabs from "./AdminTabs";
import useAuth from "../store/useAuth";
import { navigationTheme, stackScreenOptions } from "./options";

const Stack = createNativeStackNavigator();

// Reads the session and shows one of three sets of screens:
//   signed out -> login / register / browse as guest
//   couple     -> couple tab bar
//   admin      -> admin tab bar (review queue)
//   owner      -> owner tab bar
// Venue details and the 360° tour are shared and open on top of whichever set is showing.
// When `user` changes (login, logout, session expired) React Navigation
// switches sets automatically.
const RootNavigator = () => {
    const { user, loading } = useAuth();

    if (loading) {
        return <LoadingView />;
    }

    return (
        <NavigationContainer theme={navigationTheme}>
            <Stack.Navigator screenOptions={stackScreenOptions}>
                {!user ? (
                    <Stack.Group>
                        <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
                        <Stack.Screen name="Register" component={RegisterScreen} options={{ title: "Sign up" }} />
                        <Stack.Screen name="VerifyEmail" component={VerifyEmailScreen} options={{ title: "Confirm your email" }} />
                        <Stack.Screen name="GuestExplore" component={ExploreScreen} options={{ title: "Venues" }} />
                    </Stack.Group>
                ) : user.role === "owner" ? (
                    <Stack.Group>
                        <Stack.Screen name="OwnerHome" component={OwnerTabs} options={{ headerShown: false }} />
                        <Stack.Screen name="VenueForm" component={VenueFormScreen} options={{ title: "Add venue" }} />
                        <Stack.Screen name="VenuePhotos" component={VenuePhotosScreen} options={{ title: "Photos" }} />
                        <Stack.Screen name="VenueTourEdit" component={VenueTourEditScreen} options={{ title: "360° tour" }} />
                        <Stack.Screen name="VenueTourArrows" component={VenueTourArrowsScreen} options={{ title: "Connect the rooms" }} />
                    </Stack.Group>
                ) : user.role === "admin" ? (
                    <Stack.Screen name="AdminHome" component={AdminTabs} options={{ headerShown: false }} />
                ) : (
                    <Stack.Group>
                        <Stack.Screen name="CoupleHome" component={CoupleTabs} options={{ headerShown: false }} />
                        <Stack.Screen name="BookingRequest" component={BookingRequestScreen} options={{ title: "Request to book" }} />
                        <Stack.Screen name="ReviewForm" component={ReviewFormScreen} options={{ title: "Write a review" }} />
                    </Stack.Group>
                )}

                <Stack.Screen name="VenueDetails" component={VenueDetailsScreen} options={{ title: "" }} />
                <Stack.Screen name="VenueTour" component={VenueTourScreen} options={{ title: "Virtual tour" }} />
                <Stack.Screen
                    name="VenueReviews"
                    component={VenueReviewsScreen}
                    options={({ route }) => ({ title: route.params?.name ? `Reviews · ${route.params.name}` : "Reviews" })}
                />
            </Stack.Navigator>
        </NavigationContainer>
    );
};

export default RootNavigator;
