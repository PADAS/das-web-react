import addFormats from 'ajv-formats';
import Ajv2020 from 'ajv/dist/2020';
import isPlainObject from 'lodash/isPlainObject';
import mapValues from 'lodash/mapValues';
import uniq from 'lodash/uniq';

import { ATLAS_TOOLS_BY_NAME } from '../constants';

const ALTERNATIVES_KEYWORDS = ['anyOf', 'oneOf'];
// What ajv-formats accepts as a date-time, read without Date.parse, whose
// leniency differs between browsers.
const DATE_TIME_PATTERN = new RegExp([
  '^(?<year>\\d{4})-(?<month>\\d{2})-(?<day>\\d{2})',
  '[Tt\\s](?<hour>\\d{2}):(?<minute>\\d{2}):(?<second>\\d{2})(?<fraction>\\.\\d+)?',
  '(?:[Zz]|(?<offsetSign>[+-])(?<offsetHours>\\d{2}):?(?<offsetMinutes>\\d{2})?)$',
].join(''));
const MESSAGES_BY_FORMAT = {
  'date-time': 'must be an RFC 3339 date-time with an offset, such as 2026-11-20T08:00:00+03:00',
  uuid: 'must be a UUID',
};
const TYPE_NAMES_BY_TYPE = {
  array: 'a list',
  boolean: 'a boolean',
  integer: 'an integer',
  null: 'null',
  number: 'a number',
  object: 'an object',
  string: 'a string',
};
const URN_PREFIX_PATTERN = /^urn:uuid:/i;

// Compiled on first use, as most sessions call few of the tools, if any.
const validatesByToolName = new Map();
let ajv;

const getValidate = (tool) => {
  if (!validatesByToolName.has(tool.name)) {
    ajv ??= addFormats(new Ajv2020({ allErrors: true, verbose: true }));
    validatesByToolName.set(tool.name, ajv.compile(tool.inputSchema));
  }

  return validatesByToolName.get(tool.name);
};

// The format already checked that the date and the time exist.
const toUtcIsoString = (value) => {
  const parts = DATE_TIME_PATTERN.exec(value).groups;
  const offsetMinutes = (parts.offsetSign === '-' ? -1 : 1)
    * (Number(parts.offsetHours ?? 0) * 60 + Number(parts.offsetMinutes ?? 0));
  const date = new Date(0);
  date.setUTCFullYear(Number(parts.year), Number(parts.month) - 1, Number(parts.day));
  date.setUTCHours(
    Number(parts.hour),
    Number(parts.minute) - offsetMinutes,
    Number(parts.second),
    Number((parts.fraction ?? '.0').slice(1, 4).padEnd(3, '0'))
  );

  return date.toISOString();
};

// Ids are looked up case-sensitively, and the API writes them in lower case.
const normalizeValue = (schema, value) => {
  if (Array.isArray(value)) {
    const items = value.map((item, index) => normalizeValue(schema.prefixItems?.[index] ?? schema.items ?? {}, item));

    return schema.items?.format === 'uuid' || schema.items?.enum ? uniq(items) : items;
  }

  if (isPlainObject(value)) {
    return mapValues(value, (item, key) => normalizeValue(schema.properties?.[key] ?? {}, item));
  }

  if (typeof value === 'string' && schema.format === 'uuid') return value.replace(URN_PREFIX_PATTERN, '').toLowerCase();

  if (typeof value === 'string' && schema.format === 'date-time') return toUtcIsoString(value);

  return value;
};

const formatPath = (instancePath) => instancePath
  ? instancePath.slice(1).split('/').map((part, index) => {
    if (/^\d+$/.test(part)) return `[${part}]`;

    return index ? `.${part}` : part;
  }).join('')
  : 'arguments';

const formatChoice = (names) => names.length > 1
  ? `${names.slice(0, -1).join(', ')} or ${names[names.length - 1]}`
  : names[0];

const describeTypes = (types) => formatChoice(
  [types].flat().join(',').split(',').map((type) => TYPE_NAMES_BY_TYPE[type] ?? type)
);

const describeError = (error) => {
  if (error.keyword === 'additionalProperties') {
    return error.instancePath
      ? `${formatPath(error.instancePath)} has no key ${error.params.additionalProperty}`
      : `${error.params.additionalProperty} is not one of its arguments`;
  }

  if (error.keyword === 'type') return `${formatPath(error.instancePath)} must be ${describeTypes(error.params.type)}`;

  return `${formatPath(error.instancePath)} ${MESSAGES_BY_FORMAT[error.params.format] ?? error.message}`;
};

const isRequiredOnlyBranch = (branch) => Object.keys(branch).length === 1 && branch.required?.length === 1;

// The branch the arguments came closest to: one that failed on the value's
// type is furthest, and of the rest the one with the fewest errors.
const describeAlternativesError = (alternativesError, errors) => {
  const branches = alternativesError.schema;
  const path = formatPath(alternativesError.instancePath);

  if (branches.every(isRequiredOnlyBranch)) {
    const names = branches.map((branch) => branch.required[0]);
    const quantifier = alternativesError.keyword === 'oneOf' ? 'exactly one' : 'at least one';

    return `${path} needs ${quantifier} of ${formatChoice(names)}`;
  }

  if (alternativesError.params.passingSchemas) return `${path} matches more than one of its alternatives`;

  const branchPathPrefix = `${alternativesError.schemaPath}/`;
  const errorsByBranch = branches.map((_, index) => errors.filter(
    (error) => error.schemaPath.startsWith(`${branchPathPrefix}${index}/`)
  ));
  const isTypeMismatch = (branchErrors) => branchErrors.some(
    (error) => error.keyword === 'type' && error.instancePath === alternativesError.instancePath
  );
  const closestBranchErrors = errorsByBranch
    .filter((branchErrors) => branchErrors.length && !isTypeMismatch(branchErrors))
    .sort((branchErrors, otherBranchErrors) => branchErrors.length - otherBranchErrors.length)[0];

  if (closestBranchErrors) return describeError(closestBranchErrors[0]);

  return `${path} must be ${describeTypes(uniq(branches.flatMap((branch) => branch.type ?? [])))}`;
};

// Unknown keys come first, as a misspelt key also fails the rules on the
// keys the call was meant to give.
const describeErrors = (errors) => {
  const unknownKeyError = errors.find((error) => error.keyword === 'additionalProperties');
  if (unknownKeyError) return describeError(unknownKeyError);

  const alternativesError = errors.find((error) => ALTERNATIVES_KEYWORDS.includes(error.keyword));
  const otherError = errors.find((error) => !ALTERNATIVES_KEYWORDS.some(
    (keyword) => error.schemaPath.includes(`/${keyword}/`)
  ) && !ALTERNATIVES_KEYWORDS.includes(error.keyword));

  return otherError || !alternativesError
    ? describeError(otherError ?? errors[0])
    : describeAlternativesError(alternativesError, errors);
};

const invalid = (name, reason) => ({ isValid: false, message: `Invalid arguments for ${name}: ${reason}.` });

const validateToolCall = (name, args) => {
  const tool = ATLAS_TOOLS_BY_NAME[name];
  const validate = getValidate(tool);
  if (!validate(args)) return invalid(name, describeErrors(validate.errors));

  const params = normalizeValue(tool.inputSchema, args);

  if (params.since && params.until && params.since > params.until) return invalid(name, 'since is after until');

  if (params.bbox && (params.bbox[0] > params.bbox[2] || params.bbox[1] > params.bbox[3])) {
    return invalid(name, 'bbox needs west <= east and south <= north');
  }

  return { isValid: true, params };
};

export default validateToolCall;
