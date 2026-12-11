import uniqBy from 'lodash/uniqBy';
import { differenceInSeconds } from 'date-fns';
import set from 'lodash/set';
import { validate as validateUuid } from 'uuid';
import isEmpty from 'lodash/isEmpty';
import cloneDeep from 'lodash/cloneDeep';
import keyBy from 'lodash/keyBy';

import { findTimeEnvelopeIndices } from './tracks';
import { getActivePatrolsForLeaderId } from './patrols';


const STATIONARY_SUBJECT_TYPE = 'stationary-object';
const STATIONARY_RADIO_SUBTYPES = ['stationary-radio'];
const MOBILE_RADIO_SUBTYPES = ['ranger'];
const RADIO_SUBTYPES = [...STATIONARY_RADIO_SUBTYPES, ...MOBILE_RADIO_SUBTYPES];
export const RECENT_RADIO_DECAY_THRESHOLD = (30 * 60); // 30 minutes

export const subjectIsARadio = subject => RADIO_SUBTYPES.includes(subject.subject_subtype);
export const subjectIsAFixedPositionRadio = subject => STATIONARY_RADIO_SUBTYPES.includes(subject.subject_subtype);

export const subjectIsARadioWithRecentVoiceActivity = (properties) => {
  return subjectIsARadio(properties)
    && !!properties.last_voice_call_start_at
    && !['null', 'undefined'].includes(properties.last_voice_call_start_at); /* extra check for bad deserialization from mapbox-held subject data */
};

export const isRadioWithImage = (subject) => subjectIsARadio(subject) && !!subject.last_position && !!subject.last_position.properties && subject.last_position.properties.image;

const calcElapsedTimeSinceSubjectActivity = (subject) => {
  const time = new Date(subject?.last_position_date);
  if (window.isNaN(time)) return -1;

  const delta = differenceInSeconds(new Date(), time);
  if (delta > 0) return delta;

  return -1;
};

export const radioHasRecentActivity = (radio) => {
  const elapsedSeconds = calcElapsedTimeSinceSubjectActivity(radio);
  const hasRecentActivity = (elapsedSeconds >= 0) && (elapsedSeconds < RECENT_RADIO_DECAY_THRESHOLD);
  return hasRecentActivity;
};

export const getRecentRadioLocation = (subject) => {
  const coordinates = subject?.last_position?.geometry?.coordinates;

  return !!coordinates && subjectIsARadio(subject) && radioHasRecentActivity(subject)
    ? { latitude: coordinates[1], longitude: coordinates[0] }
    : null;
};

export const calcRecentRadiosFromSubjects = (...subjects) => {
  const recentRadios = subjects
    .filter(subjectIsARadio)
    .filter(radioHasRecentActivity)
    .sort((a, b) => calcElapsedTimeSinceSubjectActivity(a) - calcElapsedTimeSinceSubjectActivity(b));

  return recentRadios;
};

export const getSubjectGroupSubjects = (...groups) => groups.reduce((accumulator, group) => {
  if (group.subjects && group.subjects.length) {
    accumulator.push(...group.subjects);
  }
  if (group.subgroups && group.subgroups.length) {
    accumulator.push(...getSubjectGroupSubjects(...group.subgroups));
  }
  return accumulator;
}, []);

export const getUniqueSubjectGroupSubjects = (...groups) => uniqBy(getSubjectGroupSubjects(...groups), 'id');
export const getUniqueSubjectGroupSubjectIDs = (...groups) => getUniqueSubjectGroupSubjects(...groups).map(subject => subject.id);

export const subjectIsStatic = (subject) => subject?.is_static
  ?? subject?.properties?.is_static
  ?? subject?.last_position?.properties?.is_static
  ?? (subject?.subject_type === STATIONARY_SUBJECT_TYPE || subject?.properties?.subject_type === STATIONARY_SUBJECT_TYPE);

export const canShowTrackForSubject = subject =>
  subject.tracks_available
  && !subjectIsAFixedPositionRadio(subject);


export const getSubjectsWithViewableTrackingDataFromGroups = (...groups) => getUniqueSubjectGroupSubjects(...groups)
  .filter(canShowTrackForSubject);

// TODO: Prefer the time of the subject's current state once DAS serves it.
export const getSubjectLastUpdateTime = (subject) => subject.last_position?.properties?.coordinateProperties?.time;

export const getSubjectLastPositionCoordinates = subject => {
  return subject.last_position && subject.last_position.geometry ? subject.last_position.geometry.coordinates
    : subject.geometry ? subject.geometry.coordinates : null;
};

export const getSubjectDefaultDeviceProperty = subject => {
  const deviceStatusProperties = subject?.properties?.device_status_properties ?? subject?.device_status_properties ?? [];
  return deviceStatusProperties.find(deviceProperty => deviceProperty?.default ?? false) ?? {};
};

export const addDefaultStatusValue = (originalFeature) => {
  const feature = cloneDeep(originalFeature);
  const { properties } = feature;
  const defaultProperty = getSubjectDefaultDeviceProperty(feature);

  if (!isEmpty(defaultProperty)) {
    const propertyUnitsLabel = JSON.parse(JSON.stringify(defaultProperty.units)) ? ` ${defaultProperty.units}` : '';
    set(feature, 'properties.default_status_value', `${defaultProperty.value}${propertyUnitsLabel}`);
  }

  if (!properties?.image?.length) {
    set(feature, 'properties.default_status_label', defaultProperty.label);
  }

  return feature;
};

export const updateSubjectLastPositionFromSocketStatusUpdate = (subject, updateObj) => {
  const update = { ...updateObj };

  delete update.trace_id;
  delete update.mid;

  const returnVal = {
    ...subject,
    last_position_date: update.properties?.coordinateProperties?.time,
    last_position_status: {
      ...subject.last_position_status,
      last_voice_call_start_at: update.properties.last_voice_call_start_at,
      radio_state_at: update.properties.radio_state_at,
      radio_state: update?.properties?.state || subject?.last_position?.radio_state,
    },
    last_position: {
      ...(subject?.last_position ?? {}), ...update, properties: {
        ...(subject?.last_position?.properties ?? {}),
        ...update.properties,
        radio_state: update?.properties?.state ?? subject?.last_position?.radio_state, // API incongruency band-aid :(
      }
    },
    device_status_properties: {
      ...subject?.device_status_properties,
      ...updateObj?.device_status_properties
    }
  };

  if (Object.hasOwn(update, 'device_status_properties')) {
    returnVal.device_status_properties = update.device_status_properties;
  }

  return returnVal;
};

export const pinMapSubjectsToVirtualPosition = (mapSubjectFeatureCollection, tracks, virtualDate) => {
  return {
    ...mapSubjectFeatureCollection,
    features: mapSubjectFeatureCollection.features
      .map((feature) => {
        const trackMatch = tracks[feature.properties.id];

        if (!trackMatch) return feature;

        const [trackFeature] = trackMatch.track.features;

        // this guard clause is a bit overboard because we're potentially querying very old/quirky track data.
        if (!trackFeature || !trackFeature.geometry || !trackFeature.geometry.coordinates || !trackFeature.geometry.coordinates.length) {
          return feature;
        }

        const { properties: { coordinateProperties: { times } } } = trackFeature;
        const { until } = findTimeEnvelopeIndices(times, null, virtualDate);

        const hasUntil = until > -1;

        let index = 0;

        if (hasUntil) {
          if (until === times.length) {
            index = until - 1;
          } else {
            index = until;
          }
        }

        return {
          ...feature,
          geometry: {
            ...feature.geometry,
            coordinates: trackFeature.geometry.coordinates[index] || feature.geometry.coordinates,
          },
          properties: {
            ...feature.properties,
            coordinateProperties: {
              ...feature.properties.coordinateProperties,
              time: trackFeature.properties.coordinateProperties.times[index] || feature.properties.coordinateProperties.time,
            }
          }
        };
      }),
  };
};

export const updateDeviceStatusProperties = (existing, incoming, matchProp = 'label') =>
  Object.values(
    {
      ...keyBy(existing, matchProp),
      ...keyBy(incoming, matchProp),
    }
  );

export const markSubjectFeaturesWithActivePatrols = mapSubjects => ({
  ...mapSubjects,
  features: mapSubjects.features
    .map(feature => {
      feature.properties.ticker = getActivePatrolsForLeaderId(feature.properties.id).length ? 'P' : '';
      return feature;
    })
});

export const getDeviceStatusPropertiesForSubject = subject => {
  if (typeof subject?.device_status_properties === 'string') {
    try {
      return JSON.parse(subject.device_status_properties);
    } catch {
      return [];
    }
  }

  return subject?.device_status_properties ?? [];
};
const GEAR_SUBJECT_SUBTYPES = new Set(['ropeless_buoy_gearset', 'ropeless_buoy_device']);

export const isGearSubjectSubtype = (subject) => GEAR_SUBJECT_SUBTYPES.has(subject?.subject_subtype);

// A choice list can be set to store another subject attribute than its id,
// the default, which no subject page is found by.
export const getChoiceListSubject = (subjectStore, value) => subjectStore[value]
  ?? (validateUuid(value) ? { id: value } : null);

export const isBuoySubject = (subject) => subject?.subject_subtype === 'ropeless_buoy_gearset';

export const calcDisplayNameForSubject = (subject) => {
  if (!subject) return '';

  const primaryName = subject.name || subject.title || '';

  if (!isBuoySubject(subject)) return primaryName;

  const buoySerialNumber = subject?.device_status_properties?.find?.(prop => prop.label === 'serialNumber')?.value;

  return buoySerialNumber || primaryName;
};