import { AppRegistry, LogBox } from 'react-native';

import { name } from './app.json';
import { App } from './src/App';

// In a debug build its notes about Amazon's own packages would lie over the page
LogBox.ignoreAllLogs();

AppRegistry.registerComponent(name, () => App);
