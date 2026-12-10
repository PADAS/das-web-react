import AppRefreshFieldSet from './AppRefreshFieldSet';
import ExperimentalFeaturesFieldSet from './ExperimentalFeaturesFieldSet';
import LanguageSelect from './LanguageSelect';
import SoundFieldSet from './SoundFieldSet';
import TimeZoneFieldSet from './TimeZoneFieldSet';

const GeneralTab = () => <>
  <AppRefreshFieldSet />

  <LanguageSelect />

  <TimeZoneFieldSet />

  <SoundFieldSet />

  <ExperimentalFeaturesFieldSet />
</>;

export default GeneralTab;