import React from 'react';
import {createStackNavigator} from '@react-navigation/stack';
import Home from '../screens/Home';
import CategoryOptionsScreen from '../screens/CategoryOptionsScreen';
import BLEScanner from '../screens/BLEScanner';
import DeviceConnectedScreen from '../screens/DeviceConnectedScreen';
import WriteConfigurationScreen from '../screens/WriteConfigurationScreen';
import OTAUpdateScreen from '../screens/OTAUpdateScreen';
import BLEScan from '../screens/BLEScan';
import MapView from '../screens/MapView';
import IndoorMapScreen from '../screens/IndoorMapScreen';
import NearbyDevices from '../screens/NearbyDevices';
import {COLORS} from '../theme';

const Stack = createStackNavigator();

const AppNavigator = () => {
  return (
    <Stack.Navigator
      initialRouteName="Home"
      screenOptions={{
        headerStyle: {
          backgroundColor: COLORS.primary,
        },
        headerTintColor: COLORS.white,
        headerTitleStyle: {
          fontWeight: 'bold',
        },
      }}>
      <Stack.Screen
        name="Home"
        component={Home}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="CategoryOptionsScreen"
        component={CategoryOptionsScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="BLEScanner"
        component={BLEScanner}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="DeviceConnectedScreen"
        component={DeviceConnectedScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="WriteConfigurationScreen"
        component={WriteConfigurationScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="OTAUpdateScreen"
        component={OTAUpdateScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="BLEScan"
        component={BLEScan}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="MapView"
        component={MapView}
        options={{title: 'Map View'}}
      />
      <Stack.Screen
        name="IndoorMapScreen"
        component={IndoorMapScreen}
        options={{title: 'Indoor Map'}}
      />
      <Stack.Screen
        name="Nearby"
        component={NearbyDevices}
        options={{title: 'Nearby Devices'}}
      />
    </Stack.Navigator>
  );
};

export default AppNavigator;
