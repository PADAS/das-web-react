# AGENTS.md

## Maintaining This File

This is the repository's only context file, and every agent loads all of it. Keep it true, readable, and lean.

- **When to edit.** When a change makes something here wrong, or adds a fact that every agent working here needs. Most changes need neither.
- **What belongs.** The domain and the reasons behind it: what each concept is, who relies on it, and how it is meant to behave. Beyond that, the architecture and conventions no single file reveals. Name a file, component or symbol only when it is a stable landmark an agent would otherwise have to hunt for. Never line numbers, prop or option lists, ticket numbers, a changelog, or anything the code or a lint rule already states.
- **When this file and the code disagree.** For a fact about the product or the architecture, the code wins: correct the file. For a convention, this file wins: older code that departs from it is not a reason to rewrite it.
- **Conventions belong to the team.** Add or change one only when the user sets it, never because a file, or your own diff, happens to do something a certain way.
- **How to write.** High level, clear, concise, and when saving tokens would cost clarity, keep the words. Each fact lives once, in its section: Product for the domain and its UI, Architecture for how the app is built, Conventions for how code is written, Workflow for how work is run and checked. Prefer rewriting an existing line over adding one, and delete whatever stopped being true. Mark examples with "such as" wherever they could pass for the complete set of values.

## Product

**Project name:** EarthRanger Web Client
**Organization:** EarthRanger
**Domain:** Wildlife Conservation Technology
**Users:** Control-room operators, protected-area managers and conservation staff at sites worldwide

### Core Concepts

- **EarthRanger:** Real-time operational platform for protected areas. It brings sensor telemetry, field reports and partner data together on one map, so teams can see what is happening and respond.
- **DAS (Domain Awareness System):** EarthRanger's legacy name, kept as the name of its server and in some repository names and API references.
- **Site (tenant):** One conservation area or organization at its own domain. Each EarthRanger web app is served from that domain and talks only to its backend, so everything it shows belongs to one site.
- **Admin:** Site configuration lives in the server's admin pages. The client reads it, and what the Event Form Builder configures, and never defines either.
- **EarthRanger Web Client:** This app, which this file calls the client: the control room's map app, where a site's events, patrols, subjects and spatial data come together.
- **EarthRanger Mobile:** The rangers' iOS and Android app for filing events, running patrols and tracking themselves. Much of what the client shows was created there.
- **Event Form Builder:** The admin section where site administrators configure event types and, on sites that enable them, patrol types and subject subtypes, with their forms; v1 event types stay in the admin's own pages. The client renders the forms built there.
- **Alert Configuration:** The page where each user decides which events notify them, where and when, while DAS evaluates each new or changed event and sends the messages. The client frames it; see Analyzers and Alerts.
- **Companion products:** **Ecoscope**, the advanced analytics layer, and **Gundi**, the middleware that connects external data sources to EarthRanger.

### Events

**Events** record something that happened at a place and time: a snare found, a carcass, an arrest, a fence break, a geofence breach. Rangers file them from the field, sensors and integrations file them automatically, the public submits them through community input forms, and the control room triages and resolves them in the EarthRanger Web Client.

An event has a serial number users quote, a **title** (shown as its event type's name when it has none), a **state**, a **priority**, a **reporter** (a user, or a subject such as a ranger's radio), a time, notes, files, and `event_details`, the values captured by its type's form.

**State** is the triage lifecycle: `new` until its first edit makes it `active`, then `resolved`, with `review` for community submissions awaiting moderation. **Priority** is `300` high (red) / `200` medium (amber) / `100` low (green) / `0` none (gray). The client treats `new` events as active.

**Incident Collections** are events whose type has `is_collection`, grouping related events (a snare, a carcass and an arrest) through `contains`, each child pointing back through `is_contained_in`. An event belongs to one incident at most, and incidents do not nest. A collection has no reporter, location or time of its own. Jumping to one goes to its children, and changing its state changes theirs.

**Event types** are the templates events are filed against ("Injured Animal", "Snare"). A type has a **display name** and a **value**, the stable key the API, integrations and analysis tools know it by, unique per site and lowercased. It gives its events their **category**, their **icon**, and their default **priority** and **state**, optionally **auto-resolving** them after some hours. Its **geometry**, a point its events store as `location` or a polygon area they store as `geometry`, and whether it is a **collection** are fixed once it exists. A **read-only** type's events are filed by systems and never created or edited by hand, and an inactive type is no longer offered for new events. A type's **form** is what its events capture into `event_details`.

**Event categories** group types ("Security", "Monitoring") and are the unit of permission: users are granted reading, creating, updating and deleting events category by category. A category's permissions are created and deleted automatically with it, and an inactive category hides its types everywhere in EarthRanger but the Event Form Builder.

**Versions.** A type's form schema is **v1**, the legacy format, deprecated with a sunset date, or **v2**, the current one, and DAS serves each version from its own endpoints. The client renders both; see Form Schemas.

An event can also belong to a **patrol**, when filed during one, and be **linked** to other events.

> The codebase historically called events "reports", and many components, props and translation namespaces still do. "Event" is the preferred term.

**UI**
- **Events Feed** (`/events`): the filtered, sorted feed. The filter drives the map too.
- **Event Overview** (`/events/:id`, `/events/new`): a header with the state menu and actions; **Details**, **Activity**, **Links** and **History** (the audit trail) in one scrolling body; and a footer to add notes, files and events and to save.
- **Creating an event** starts from the Add button's event type picker, offered in the Events tab, on the map and its popups, in patrols, and inside an open event. Adding one from inside another event groups both into an incident.
- **Map**: points as markers, clustered with subjects, and polygons as priority-colored fills. Unsaved edits to the open event preview on the map.
- **Community input** (`/community/:value/*`): a public page that reuses Event Overview so unauthenticated users can submit events.

**Key files**
- `ducks/events.js`: fetching and saving events, notes and files; the event store, feeds and map events; socket updates.
- `utils/events.js`: titles, priority colors, collections, new-event defaults and filter matching.
- `ducks/event-types/`, `ducks/event-categories/`, `selectors/event-types/`: types, categories, and which types the user can create.
- `ducks/event-schemas/`: form schemas, per event type and event.
- `ducks/event-filter/`, `EventFilter/`: the event filter and its UI.
- `SideBar/EventsManager/`: the Events tab routes, the feed, and Event Overview, whose form lives in `EventOverview/ReportDetailView`.
- `SideBar/useReportsFeed/`: the feed's paginated fetching.
- `AddItemButton/`: the Add button and its type pickers.

### Subjects, Observations, and Tracks

**Subjects** are what EarthRanger tracks on the map, such as collared animals, rangers, vehicles, aircraft, and stationary objects like camera traps or weather stations. The devices assigned to them locate and describe them. A `subject_subtype` (`elephant`, `ranger`, `stationary-radio`) classifies a subject and implies its broad `subject_type` (`wildlife`, `person`, `vehicle`, `stationary-object`); sites define both vocabularies. A subject carries its `last_position` and when it was reported, whether `tracks_available`, and `device_status_properties`, the device's latest labeled readings (battery, temperature, radio state), one of which may be the default.

**Subject groups** are a nested hierarchy configured in the admin, with names unique per site. Along with source groups, they decide which subjects a user can see, and they organize the Subjects tab and, without it, the Map Layers subject list. A subject may belong to several groups or to none, and a group may sit under several others, so either can show more than once; that Map Layers list leaves out subjects in no group. Subtypes classify subjects but never group them in a list.

**Sources and observations.** A **source**, the physical device (a GPS collar, a radio, a satellite tag), sends **observations**, timestamped positions with telemetry, which the server attributes to a subject. The client never handles sources: it reads everything by subject.

Some subjects are handled differently:
- **Static sensors** (`is_static`, or the `stationary-object` type) draw as a label showing their default reading, with no track or heatmap.
- **Radios** (`ranger`, `stationary-radio`) report a radio state and their last voice call. Inactive radios can be hidden from Settings → Map, and a radio in alarm plays a sound.
- **Gear** subjects are left out of every subject display; see Gear.
- **Messageable** subjects can be sent messages; see Messaging.

**Tracks** are a subject's timestamped path, newest first. Permission caps how far back a user may read, so a short track can be a permission result rather than missing data.

**Track length** is how many days back tracks reach, a custom number or the event filter's "from" date, and survives reloads. **Track state** is hidden (default), visible or pinned. Clicking a subject on the map shows its track, and clicking anywhere else clears every visible track, but not pinned ones.

Tracks can be colored by the time of day they were recorded, in a chosen time zone. The **subject heatmap** is a density surface of the track points of the subjects added to it.

While the time slider is active, each subject sits at its last track point before the virtual date, and tracks and heatmaps are trimmed to the track length ending there.

**UI**
- **Map**: subject icons, clustered with events when clustering is on; static sensors as labels; unread message badges on messageable subjects.
- **Tracks**: a line in the subject's color. Clicking a timepoint opens that observation, with an Add button stamped with its time.
- **Subject popup**: the latest position and readings, and controls for the track, heatmap, messages and the **subject history** modal of its observations.
- **Track and heatmap legends**: the subjects shown, the time-of-day coloring toggle, and Track Settings for track length.
- **Map Layers → Subjects** (`/layers`): with the Subjects tab, the last sub-tab, a single row that shows or hides every subject and toggles their heatmap. Without it, the first sub-tab: the group tree or a flat list, where a row controls a subject's visibility, track, heatmap and messages, and a group row, all its subjects'.
- **Subjects tab** (`/subjects?type=:value`), behind the `subject_schemas` preview feature: a tab for each of the first four subject types and an Other tab for the rest, leaving out the subjects of disabled types and subtypes. Each is a tree of the subject groups holding that type's subjects, nested as in the admin, then its subjects in no group, with its own search, where a matching group name brings its whole subtree; ungrouping flattens it to its subjects, searched by name, and sorting moves only subjects, while groups stay in name order and types in their Event Form Builder order. Rows show, track and heatmap the subjects under them; a group row opens its page. Until a reload, the tab reopens on the type, expanded rows and scroll the user left.
- **Subject group page** (`/subjects/groups/:subjectGroupId`): a table of the group's own subjects, then one for each group directly under it, whatever their type: its subjects, with a column for each field their subtypes' schemas feature, then its own groups as rows that open their pages, never expanding in place. Its search matches the group's direct children, subjects and groups alike, or once ungrouped, every subject under it, and a search naming the group itself lists everything, as in the tab. Groups are addressed by id, since only that stays stable, and nesting never shows in the URL or the breadcrumbs.
- **Subject page** (`/subjects/:subjectId`): the subject's map actions, with a zoom to its track within the track length, over three tabs. **Overview** shows its last update and its device's latest readings. **Links** lists the events it reported and the patrols it led by time; DAS cannot sort patrols by time or filter them by team member, so the led ones come in one request and the patrols it only joined are left out. **Historical Data** pages through its observations, one column per reading, and names each observer by its source's provider, or by the provider's key for users who may not read providers. A position at 0, 0 is DAS's mark for none. The page returns to the tab once DAS says the subject is gone or hidden, or fails to load one the client never held, and gear has no page. Wherever a subject is named, its name links to the page, and a select holding one, such as Reported By or a choice list of subjects, has a button beside it that opens the page; a choice list links its choices only when it stores subject ids, its default.

**Key files**
- `ducks/subjects.js`: fetching map subjects and subject groups; the subject store; socket updates.
- `selectors/subjects/`: the map's subject features, positioned for the time slider; the groups Map Layers renders.
- `utils/subjects.js`: which subjects are static, radios or gear, which can show a track, and positions at the virtual date.
- `ducks/tracks/`, `utils/tracks.js`, `selectors/tracks/`: fetching, caching and extending tracks, track settings, and trimming to the track length and the time slider. The store keeps the user's own track length beside any set for the session, so read the one in effect through `selectTrackSettings`.
- `ducks/map-ui/`: track state, heatmap subjects, and the map display toggles.
- `ducks/observations.js`: observations for the history modal and timepoint popups.
- `SubjectsLayer/`, `StaticSensorsLayer/`, `TracksLayer/`, `SubjectHeatLayer/`, `MessageBadgeLayer/`: the map layers.
- `SubjectPopup/`, `SubjectControls/`, `TimepointPopup/`, `SubjectHistoricalDataModal/`: the popups, their controls, and the history modal.
- `TrackLegend/`, `SubjectTrackLegend/`, `SubjectHeatmapLegend/`: the legends and Track Settings.
- `SideBar/MapLayersTab/SubjectsTab/`: the Map Layers subject list.
- `SubjectLink/`, `ViewSubjectLink/`, `hooks/useHasSubjectPage/`: the links to the subject page, and when a subject has one.
- `SideBar/SubjectsManager/`: the Subjects tab, subject group page and subject page; `ducks/subject-types/`, `ducks/subject-subtype-schemas/`, `ducks/subject-list-filter/`, `ducks/subjects-tab/` and `selectors/subject-types/` hold their types, schemas, list filter, and the tab and rows left open.
- `Map/index.js`: fetching map subjects as the map moves, subject clicks, and clearing unpinned tracks.

### Patrols

**Patrols** are timed field activities, such as on foot, by vehicle, by air or by boat, carried out by a team. They answer who went where, when, and what they found. A patrol itself is thin: a serial number, a title (falling back to its current leg's type), a priority from its type, notes and files. Everything operational lives on its **legs**. Almost everything the client shows about a patrol, from its state to its route, is computed from them.

**Legs** each hold one stretch of the patrol: a patrol type, start and end times and locations, the team and tracking, and the values of two forms, the universal fields (`segment_details`) and the type's fields (`type_details`). Creating a patrol creates its first leg; a running patrol continues with a new leg, possibly of another type, such as on foot and then by vehicle.

> The API calls legs "patrol segments". UI copy says "leg"; code names often follow the API.

**Patrol types** are the templates legs belong to ("Foot Patrol", "Vehicle Patrol"). A type has a **display name** and a **value**, the stable key the API, integrations and analysis tools know it by, unique per site. It gives its legs their **icon**, and new patrols their default **priority**. An inactive type is no longer offered for new patrols. A type's **form** is what its legs capture into `type_details`.

Patrols have no categories: permissions are granted across every type at once.

**Universal patrol fields** are one site-wide form every leg renders above its type's fields, captured into `segment_details`.

**Plan and actuals.** A leg's `scheduled_start` and `scheduled_end` are the plan; its `time_range` (`start_time`, `end_time`) is what happened, and the leg form decides which one a time goes into. A future start saved without "Automatically start" is a plan, fulfilled with the Start action. With it, or with a start in the past, it is written as the actual start, and the patrol begins by itself when it arrives. Ends work the same way. Only the first leg may keep a planned start; later legs begin by themselves.

**Legs run in order,** sorted by their start. When the client adds a leg, it also ends the previous one at the new leg's start, in the same update, if it has no end yet. A leg with no end is read as having ended when the next one began.

**Pauses** are legs marked `is_pause`. Pausing closes the running leg and opens a copy of it as a pause at the same instant; resuming closes the pause and opens another copy. A pause tracks nobody and has no form fields. The API omits pauses from patrol reads unless asked, so every patrol request here asks for them.

**Team & Tracking** says who went and what reported their position, from choices in the admin's patrol configuration:
- a **team**, only a name, with no members of its own;
- **team members**, people from the configured subject groups;
- **assets**, the vehicles, aircraft, radios and GPS units taken along;
- the **team lead**, the leg's `leader`, which the API and its filter call "tracked by".

**State.** The API stores only `open`, `done` and `cancelled`. The UI computes a richer state from the leg times:

| UI state | Condition |
|---|---|
| `cancelled` | the API state is `cancelled` |
| `done` | the API state is `done`, or every leg has ended |
| `invalid` | no legs, or a first leg with no start of any kind |
| `active` | the first leg has begun and some leg has not ended |
| `paused` | as `active`, and the leg now running is a pause |
| `start_overdue` | not begun, and the first leg's planned start passed more than 30 minutes ago |
| `ready_to_start` | not begun, and its start is less than an hour away (or passed less than 30 minutes ago) |
| `scheduled` | not begun, and its start is more than an hour away |

A leg takes the patrol's state and its place in it: only the first leg can be ready to start or overdue, a leg that never began before the patrol ended or was called off shows as "never ran", and a finished leg stays `done` on a cancelled patrol.

**Status changes** follow the state:
- **Start** (scheduled, ready to start, overdue) begins the first leg now.
- **Pause** and **Resume** switch between a leg and a pause.
- **End** (active, paused) closes every open leg now; a leg that never ran keeps its plan and gets no start.
- **Cancel** (anything not yet over) calls the patrol off and leaves its legs as they were.
- **Restore** (done, cancelled) reopens the legs that ending closed, and the patrol takes whatever state they give it.

**Figures** derived for a patrol and each leg: duration, paused time, active time, distance (the leads' tracks summed leg by leg, or one chosen subject's), and the event count. Until the patrol begins, only the event count has a value.

**Tracks.** A patrol's route is the tracks of every subject its legs tracked, lead first, each cut to that subject's legs; pauses contribute nothing. They draw once the patrol begins, whatever a later leg says, one line per subject, with pins at the start, the end, handovers and pauses. Visibility cycles like a subject's track, a map click clears visible ones except those led by the clicked subject, and the track length and time slider bound them. While a patrol track is shown, the regular tracks of its subjects are dimmed.

**Events** join a patrol through a leg: an event lists its legs in `patrol_segments` and its patrol in `patrols`, and a patrol's events are its legs'. An event belongs to one patrol at most, and only a patrol that began can take one. An event added from Patrol Overview, or added to a patrol from Event Overview or the Events Feed, goes to the leg the server picks for the event's time; one added from Leg Overview goes to that leg. Removing an event takes it off the whole patrol, even from Leg Overview, and keeps the server from linking it again on its own.

**Mobile patrols.** A patrol run from EarthRanger Mobile carries `provenance: 'mobile'`: while one is under way it takes no new legs and offers only End, and its legs can be edited only once done or cancelled.

**UI**
- **Patrols Feed** (`/patrols`): ordered ready to start → overdue → active → paused → scheduled → done → cancelled, then by the latest edit to the patrol or its legs. Its date range is shared with the event filter and matches patrols that overlap it, or only those starting in it. A row's status change applies at once.
- **New Patrol** (`/patrols/new?patrol-type=:id`): from the Add button's patrol type picker; a title and the first leg's form.
- **Patrol Overview** (`/patrols/:patrolId`): the leg table, pauses included, the figures and a timeline under **Overview**, the audit trail under **History**, and a footer to add notes, files and events and to save.
- **New Leg** (`/patrols/:patrolId/legs/new`): pre-filled from the previous leg, until the patrol is done, cancelled or invalid.
- **Leg Overview** (`/patrols/:patrolId/legs/:legId`): the leg or pause with its state, values, figures and timeline, and a footer to add notes, files and events while it runs, or to edit it.
- **Edit Leg** (`/patrols/:patrolId/legs/:legId/edit`): times bounded by the legs around it; a pause edits only times and locations.
- **Map**: the tracks and pins, and a legend that can hide single subjects.

**Key files**
- `ducks/patrols/`: fetching, creating and updating patrols, notes and files; the patrol store and feed; team and tracking options; patrol track state; socket updates.
- `ducks/patrol-types.js`, `ducks/patrol-schemas/`: patrol types, and the universal and per-type schemas.
- `ducks/patrol-filter/`, `utils/patrol-filter.js`: the patrol filter and the request it becomes.
- `utils/patrols.js`: UI and leg states, status change updates, durations, feed ordering, and map pins.
- `selectors/patrols/`: patrol tracks per subject and leg, distances, tracked subjects.
- `SideBar/PatrolsManager/`: the Patrols tab routes and screens, and the shared `LegForm`.
- `PatrolTracks/`, `PatrolTrackLayer/`, `PatrolStartStopLayer/`, `PatrolTrackLegend/`: the map layers and legend.
- `LinkEventModal/`, `hooks/useEventLinking/`, `selectors/event-links/`: adding an event to a patrol or an incident and removing it, and who may, from the menus, the activity sections and the Links section.

### Gear

**Gear** is ropeless fishing equipment. A **gearset** is a single trap on the seabed or a **trawl** of several, each marked by a buoy **device** that surfaces on command instead of a line to the surface. Manufacturer integrations report it; this client only displays it.

A gearset has a label, a manufacturer, and devices with their positions and last deployment. A set with no located device is not drawn.

**Gear subjects.** A gearset is also a subject (`ropeless_buoy_gearset`, or the older `ropeless_buoy_device`), so gear comes back in subject reads too. The client keeps those subjects out of every subject display, so each set appears once, from the gear list.

Gear needs the permission to view it regardless of location, and refreshes by polling rather than over the socket. Hidden gear always survives a reload.

**UI**
- **Gear tab** (`/gear`): the gearsets, grouped by manufacturer or flat with the grouping and sort controls of Map Layers → Subjects; a row toggles visibility and jumps to the set.
- **Map**: a single set as a point, a trawl as a line through its devices, unaffected by the time slider; either opens the **gear popup**.

**Key files**
- `ducks/gear/`: fetching and polling the gear list, and hidden gear.
- `utils/gear.js`: labels, search, grouping, sorting, and the map features.
- `SideBar/GearTab/`, `GearLayer/`, `GearPopup/`: the tab, the map layer and its popup.

### Spatial Features

**Spatial features** are the map's fixed reference data: boundaries, roads, fences, rivers, water points, ranger posts. Sites load them in the admin; the client only displays them.

They come in three levels:
- a **featureset** (the admin's "display category") is a grouping users toggle, such as "Boundaries";
- a **feature type** belongs to one featureset and sets its features' default style;
- a **feature** has a name, one geometry (points, lines or polygons), and style keys of its own that override its type's, key by key.

**UI**
- **Map Layers → Features** (`/layers`): the featureset → type → feature tree, with visibility at every level. Jumping to a feature shows it and opens its popup.
- **Map**: features can be labeled with their names from Settings → Map. Clicking a point, a line or a polygon's border opens the **feature popup** there, with the feature's attributes and an Add button that creates an event or patrol at that spot. A polygon's fill counts as empty map, and anything above a line that opens something when clicked, such as a point, a subject or an event, takes the click, while tracks and heatmaps let it through. The popup shows the attributes it last loaded at once and refreshes them each time it opens.

**Key files**
- `ducks/features.js`, `selectors/features/`: the featureset summary, and fetching each feature's attributes, kept until sign-out.
- `SideBar/MapLayersTab/FeaturesTab/`: the Map Layers feature tree.
- `SpatialFeaturesLayer/`: the vector tile source and its layers.
- `FeatureSymbolPopup/`: the feature popup.

### Basemaps and Quick Links

**Basemaps** are the imagery or cartography beneath the data, set in the admin. The default is the EarthRanger Terrain Map; others are either a Mapbox style, which replaces the whole map style, or a raster tile service (XYZ or WMS). The user's choice survives a reload.

**Map quick links** (the API's "quicklinks", which the code still calls maps) are saved views set in the admin, a center and a zoom, such as a park or one of its sectors. The client lists them by their displayed title, falling back to the name when they have none. The last one picked, or else the site's default, or else the first, is the **home map**. The map opens on a link's `lnglat` query parameter, else where the user left it if they chose to restore the map position, else on the home map.

**UI**
- **Base layer control** on the map: the basemap picker.
- **Quick links** in the top bar: a split button whose main part jumps to the home map, and whose arrow opens the menu where picking a link jumps there and makes it the home map. The arrow hides when the menu would hold only the home map.

**Key files**
- `ducks/layers.js`, `ducks/maps.js`: the basemaps and the chosen one; the quick links and the home map.
- `MapBaseLayerControl/`: the basemap picker.
- `BaseLayerRenderer/`: the raster basemaps; `EarthRangerMap/` applies a Mapbox style one.
- `Nav/NavHomeMenu/`: the quick links split button and menu.

### Analyzers and Alerts

**Analyzers** are server-side rules that watch the tracks of a subject group and raise an event when the movement matches a pattern: a geofence crossed, a subject near a feature or another subject, a collar that stopped moving, a drop in speed. Their findings reach the client as ordinary events; the client only draws where the spatial analyzers apply.

**Spatial analyzers** are the geofence and feature-proximity ones. The client reads the active ones once at startup and draws their features: a geofence's warning and critical lines or polygons, or a proximity analyzer's features buffered by its distance threshold.

**Alerts** are personal rules for which events, under which conditions and at which hours, notify a user by email, WhatsApp or SMS. DAS sends them; the client frames the Alert Configuration page in an iframe, in Settings → Alerts and in a global menu modal.

**UI**
- **Map Layers → Analyzers** (`/layers`): the spatial analyzers, to toggle and jump to.
- **Map**: dashed outlines in their warning or critical color. Clicking one opens the **analyzer popup**, which links to its admin page.

**Key files**
- `ducks/analyzers.js`: fetching the spatial analyzers and their features, and buffering proximity ones.
- `AnalyzersLayer/`, `AnalyzerConfigPopup/`: the map layer and its popup.
- `SideBar/MapLayersTab/AnalyzersTab/`: the Map Layers analyzer list.
- `AlertsModal/`: the alerts modal.

### Messaging

**Messaging** is two-way text between users and subjects in the field, carried by the subject's device, such as a ranger's radio or an inReach satellite messenger. An `outbox` message goes to a subject; an `inbox` one comes from its device. A subject can be messaged when it carries a `messaging` array, one entry per capable device, and the client always sends over the first.

**Delivery is not instant.** A sent message starts `pending` and turns `sent` or `errored` once the provider answers; incoming ones arrive `received`. A sent message appears only when the socket echoes it back.

**Read state is shared.** `read` is one flag per message for the whole site, so opening a subject's thread marks its messages read for everyone. The top bar counts every unread message, and the map badges count them per subject.

**UI**
- **Messages menu** in the top bar: the latest message per subject, each opening its thread, and New Message.
- **Subject messages**: a subject's thread and input, from the subject popup, its Map Layers row, or its map badge.

**Key files**
- `ducks/messaging.js`, `utils/messaging.js`: fetching, sending and marking messages read; which messages and subjects are shown.
- `Nav/MessageMenu.js`, `MessageList/`, `MessageInput/`, `MessagingSelect/`: the top bar menu, the message lists, the input, and the subject picker.
- `SubjectMessagesPopover/`, `SubjectMessagesPopup/`, `MessageBadgeLayer/`: the thread from subject controls and from a badge, and the badges.

### Time Slider

The **time slider** replays the map at a past moment, the **virtual date**, so the control room can see where subjects were and what had been reported when something happened. It moves within the event filter's date range, up to its end or now, and starts at the end; changing the range sends it back there. The virtual date is client-only: no request carries it, and closing the slider or reloading returns to the present.

While it is open:
- events reported after the virtual date are hidden and the rest fade with their distance from it; an event's state is not rewound;
- subjects, tracks, heatmaps and patrol tracks follow it as their sections describe, nothing drawn reaches back before the range's start, and the map fetches only subjects updated within the range;
- clustering is off.

**UI**
- **Time slider**: a bar along the bottom of the map to drag or play through the range, opened from its map control, with a date picker that edits the event filter's range.

**Key files**
- `ducks/timeslider.js`: whether the slider is open, and the virtual date.
- `TimeSlider/`, `TimeSliderMapControl/`: the slider and its map control.
- `selectors/events.js`, `utils/event-vector-tiles.js`: hiding and fading map events at the virtual date.

### Coordinate Systems

Positions are stored and sent as **WGS84** longitude and latitude, but users read and type them in the format they choose: DEG, DMS, DDM, UTM, MGRS, or a **coordinate reference system** added from the EPSG registry bundled with the client. DEG is always offered and is the fallback.

**One format everywhere.** The chosen format is a single preference: every coordinate shown or typed follows it, and changing it from any format toggle changes it app-wide. Settings decide which formats the toggles offer. A point outside an added system's area of use has no value in it, so it shows in DEG or as unavailable, and while such a system is chosen the map outlines its area. These choices live in the browser, not in the user's account.

**UI**
- **Settings → Map → Coordinate systems**: the offered formats, and adding an EPSG system.
- **Location picker**: a position typed in the chosen format or picked on the map, for events, patrol legs and form location fields.
- **Cursor coordinates** on the map: the pointer's position, and a search that jumps to coordinates or a place.

**Key files**
- `utils/location/`: parsing and formatting every format, and loading the EPSG registry.
- `ducks/coordinate-reference-systems/`: the offered formats and the added systems; the chosen one is a user preference in `ducks/user-preferences/`.
- `GpsFormatToggle/`, `GpsInput/`, `LocationPicker/`, `CursorGpsDisplay/`: the toggle, the coordinate input, the location picker and the cursor coordinates.
- `SideBar/SettingsPane/MapTab/CoordinateSystemSettingsView/`: the settings screen.
- `Map/layers/useCrsBoundingBoxLayer/`: the area outline.

### Accounts and Access

**Signing in.** The site's status, read before anything renders, sets one way to sign in:
- **Username and password** (`require_idp` off): the DAS OAuth password grant.
- **Auth0** (`require_idp` on): through EarthRanger Identity. These sites are mid-migration, so an account not linked yet goes to the server's account linker. A site may also offer a **managed user** button, for accounts in its own Auth0 connection.

Either way the client gets an access token, Auth0's used as is, kept in a cookie and in Redux and sent as a `Bearer` header.

**Sessions.** Without a token the app redirects to login, and where the EULA is enabled, to the EULA until the user accepts it. A 401 renews the token silently, or sends the user back through Auth0 when the server asks for a fresh second factor; only when that fails is the session cleared. Signing out drops the token, the selected profile and every globally resettable slice.

**Profiles** are other accounts a user may act as, PIN-protected when they have one. The chosen profile survives a reload; while it is active, requests carry a `USER-PROFILE` header and permissions come from the profile.

**Geographic permissions** let some users see only the events near them, so the client sends the device's location with event requests.

**UI**
- **Login** (`/login`) and **EULA** (`/eula`).
- **User menu** in the top bar: switch profile, sign out.

**Key files**
- `Login/`, `Auth0TokenManager/`: signing in, and the Auth0 callback with account linking.
- `RequireAccessToken/`, `RequireEulaConfirmation/`, `views/EULA/`: the guards and the EULA page.
- `ducks/auth.js`, `ducks/user.js`: the token, the user and their profiles.
- `selectors/user/`: the active user, meaning the profile while one is active, and its permissions.
- `utils/auth-recovery.js`, `hooks/useAuthRecovery.js`: the 401 recovery.
- `utils/geo-perms.js`: which users are geographically restricted.
- `UserMenu/`, `ProfilePINModal/`: the user menu and the profile PIN prompt.

### Otus

**Otus** is EarthRanger's field-intelligence agent, shown to users as **Atlas**: a chat where users ask operational questions about their site, such as which collars went quiet or how a patrol covered its area, and get answers drawn from the site's live data, sometimes with a map, chart, table or file. It is a separate web app with its own repository and deployment; the client only embeds it, as it does the alerts page.

**Connection.** Each cluster runs one Otus, and the server sends its URL in the system status's `otus_settings.url` only to superusers, and only where the `otus` preview feature is on; the client clears it on sign-out, and `REACT_APP_OTUS_URL` overrides it for local development. The client frames that URL in embedded mode and, each time Otus says it is ready, asks the server for an **Atlas token**: read-only, short-lived, never outliving the user's own token, and with no refresh token. It hands Otus that token, its expiry and the site URL over `postMessage`, so the user's own token never reaches Otus. A failed request shows the tab's load error, whose Try again reloads the frame, unless the user's own token has too little time left to share, when the tab asks them to log in again instead. Otus then reads the site as the signed-in user, never as an active profile, and never writes to it. Otus accepts being framed only by origins it allows, so an embed that stays blank is usually Otus's configuration, not this client's.

**Conversations** belong to Otus, per user and site, so they survive a reload. Since Otus starts a sandbox per user, the frame loads on the tab's first visit, then stays alive while the user switches tabs.

**Tools.** Atlas shows its answers in the client by calling the client's tools, such as setting the events filter, opening a patrol or moving the map. Each call says what it did, or why it did nothing, such as a feature the site has turned off. A filter Atlas sets is the user's filter, date range included, as if they had set it themselves. Its side effects last only for the session: the track length a track window sets, and the date range a tool moves the time slider over, give way to the user's own when the slider closes, on reload, or once they change the setting, while tracks reach back at most 365 days and a longer window opens the time slider. Only tools whose result depends on the present close the time slider, and say so: showing a subject, and track or heatmap windows that run to now. Others leave it open and say when it hides what they showed. The map moves of one Atlas reply make one browser history entry, so Back returns the map to where it was, unless the user navigated while it moved. Reloading or opening a shared link does not move it back. Browser agents get the same tools through WebMCP, for every signed-in user, with no flag.

**UI**
- **Otus tab** (`/atlas`): the client's own header, whose New conversation and Recent buttons it relays to the frame, and whose Recent button shows pressed while Otus reports its conversation list open, above the Otus frame. On medium layouts and up the panel resizes by drag or keyboard, its width survives a reload, and the map's padding follows it. Otus reports each reply with its thread; those that land while the tab is closed badge its tab link with the number of unread conversations, kept across reloads until the tab is opened. Screen readers hear the count as it rises.

**Key files**
- `SideBar/OtusTab/`: the frame, the handshake, the resizing, and the header.
- `AtlasTools/`: the tools; see Atlas Tools.
- `ducks/atlas-token/`: requesting the Atlas token.
- `ducks/system-config/`: the Otus URL.
- `selectors/otus/`, `utils/otus.js`: the panel width and its bounds.

### App Chrome

The map fills the screen, framed by a top bar and a sidebar whose icon rail expands into the global menu. On small layouts the rail hides, and an open tab or the menu covers the map.

**Top bar:** on small layouts the main menu button, then the logo, the map quick links, the system status, messages, notifications, and the user menu. The logo shows from large layouts up, and on small layouts the system status moves to the left, balancing the two sides.
- **System status** rolls four health checks into one badge: the browser's network, the server, the realtime socket, and each data integration's last heartbeat. It is how the control room tells a quiet site from a broken feed.
- **Notifications** hold EarthRanger announcements and, when a new client version is installed, the prompt to reload.

**Sidebar:** an icon rail and one panel, opened by the URL. The panel shows when the path starts with an enabled tab, and closing it goes to `/`, where the map shows a floating event filter. A hidden tab's route redirects to `/`. The main menu button, atop the rail, expands it below the top bar into the labeled tabs and the global menu, and whatever sits beside the rail, such as the panel, the time slider and the map's offsets, makes room for it. On small layouts the button moves to the top bar and opens the menu over the whole screen, headed by the logo and a close button, and following a tab closes it.

| Tab | Condition |
|---|---|
| **Events** | `EVENTS` flag |
| **Patrols** | `PATROL_MANAGEMENT` flag + patrol read permission |
| **Subjects** | `SUBJECTS` flag + `subject_schemas` preview feature |
| **Gear** | the site has gear |
| **Map Layers** | `ANALYZERS`, `SPATIAL_FEATURES`, `SUBJECTS` or `EVENTS` flag |
| **Otus** | an Otus URL; see Otus |
| **Settings** | always |

**Map Layers** has Subjects, Features, Analyzers and Events sub-tabs, each behind its own flag; the first three share one search. Events shows or hides events on the map and toggles their heatmap. What a user hides survives a reload only if they chose to restore map layers in Settings → General.

**Settings** has three sub-tabs:
- **General**: which UI state survives a reload, the UI language, sounds, and overrides for the development feature flags in use.
- **Map**: map behavior and display options, and coordinate systems.
- **Alerts**: the alerts page, behind the `ALERTS` flag and the alert rule read permission.

**Global menu:** the expanded rail, under the tabs: Tableau, the alerts modal, Contact Support and Community; learning links; data exports; the other EarthRanger apps and the mobile app stores; then the system status, legal links and versions. Admin and Gundi show only when the active user or profile is staff, and each export needs its own flag or permission. On a phone, its own app store link moves to the top. The field reports export applies the current event filter.

**Key files**
- `Nav/`: the top bar.
- `SystemStatus/`, `ducks/system-status.js`: the system status and its health checks.
- `NotificationMenu/`, `ServiceWorkerWatcher/`: notifications and the new version prompt.
- `SideBar/`: the rail, the panel, and which tabs show; `SideBar/MapLayersTab/` and `SideBar/SettingsPane/` hold their sub-tabs.
- `ducks/map-layer-filter/`: what Map Layers hides, its search, and its grouping and sort.
- `SideBar/GlobalMenu/`, `SideBar/NavigationMenuButton/`, `ducks/side-bar.js`: the global menu, the main menu button, and whether the menu is expanded.
- `ducks/modals.js`, `ModalRenderer/`: the modal stack every modal opens through.

## Architecture

### Technical Stack

- **Runtime and tooling:** Node 26, Yarn 4 through Corepack, Vite 8, ESLint, Stylelint
- **UI:** React 19; `react-bootstrap` (Bootstrap 5); Sass modules; EarthRanger design tokens (`@allenai/design-system`)
- **Routing:** React Router 8 declarative mode, with `BrowserRouter`
- **State:** Redux 5 with `redux-thunk`, `redux-promise` and `reselect`, through `react-redux`; persistence through `redux-persist`
- **Map:** Mapbox GL
- **HTTP and real-time:** Axios, Socket.IO
- **Auth:** `@auth0/auth0-react`
- **Geo and utilities:** `@turf/turf`, `proj4`, `geodesy`, `date-fns`, `lodash`, `@dnd-kit`
- **i18n:** `i18next`, cached in localStorage in front of the HTTP backend
- **Testing:** Jest with `jest-fixed-jsdom`, React Testing Library, MSW, `socket.io-mock`
- **Analytics:** `react-ga4`
- **Delivery:** an nginx Docker image, built and deployed by GitHub Actions; a Workbox service worker

All application source is `.js`, including JSX — Vite compiles every source `.js` as JSX. Environment variables are exposed under the `REACT_APP_` prefix and baked in at build time.

### Project Structure

- `index.html`, `src/index.js`: the document and the bootstrap, with the top-level routes
- `src/App.js`: the authenticated shell
- `src/config.js`: the Auth0 config, overridden per environment at runtime
- `src/store.js`, `src/reducers/`: the store, the root reducer, per-slice persistence, and the sign-out reset
- `src/{ComponentName}/`: the component folders, nested under their parent once they belong to one
- `src/common/`: shared assets and global SCSS partials
- `src/ducks/`, `src/selectors/`, `src/hooks/`, `src/utils/`: the Redux logic per domain, the reselect selectors, shared hooks and general utilities
- `src/views/`: full-page views rendered outside the app shell
- `src/constants/`: shared constants, route patterns, and every env variable
- `public/locales/`: translations
- `src/setupTests.js`, `src/test-utils.jsx`, `src/i18nForTests.js`, `src/__test-helpers/`, `jest-config/`: the test setup, the provider-wrapping `render`, fixtures and mocks
- `vite.config.mjs`, `eslint.config.mjs`, `stylelint.config.mjs`: build and lint config
- `Dockerfile.mt`, `mt-nginx.conf`, `.github/workflows/`: the image, its nginx config, and the pipelines that build and deploy them

### Routing

The app is served under `REACT_APP_ROUTE_PREFIX`, `/` on a site. In the image, nginx falls back to `index.html` only for the top-level paths `mt-nginx.conf` lists, such as `/events` or `/login`, so a new one must be added there and to `CLIENT_NAVIGATION_PATTERN` in `src/sw-custom.js`, and it answers an empty `config.js` when the deployment provides none. `constants/routes.js` holds the top-level routes: login, EULA and community sit above the shell, and everything else falls through to the authenticated app. Inside it, `SideBar/` routes each tab by its `TAB_KEYS` segment (`events`, `patrols`, `subjects`, `gear`, `layers`, `atlas` for the Otus tab, `settings`), and the Events, Patrols and Subjects managers nest their own routes. Elsewhere, read the tab and item from the URL with `getCurrentTabFromURL` / `getCurrentIdFromURL` in `utils/navigation.js`.

Navigate with the app's `hooks/useNavigate`, not React Router's, so a form with unsaved changes can prompt before the user leaves.

### State and Data Loading

`state.data` holds API data and `state.view` UI state. All Redux logic for a domain lives in its duck, and derived state belongs in a reselect selector, not in a component. Slices that must survive a reload are wrapped in `persistReducer` at the root, and slices that must be cleared on sign-out in `globallyResettableReducer`.

Reference data every screen depends on (types, schemas, categories, quick links, subject groups, analyzers, team and tracking options) is fetched once when the shell mounts, and screens read it from the store rather than fetching it again. Events, patrols, subjects and messages then stay current over the socket; see Real Time.

### API Layer

Ducks call Axios directly with `API_URL` / `API_V2_URL` from `src/constants/`. `RequestConfigManager` configures the shared instance: the `Bearer` token, the `USER-PROFILE` header while a profile is active, and the 401 recovery. `skipAuth` does not drop the token; it only keeps a public or best-effort request out of that recovery. Responses are used as DAS sends them, in snake_case, with no mapping.

### Real Time

`withSocketConnection` opens one Socket.IO connection for the authenticated shell and shares it through `SocketContext`. Events, patrols, subjects, their tracks and messages stay live through it; gear is polled instead. The client sends the server its event and patrol filters, again whenever they change, and the server tags each event and patrol push with whether it still matches them, so the ducks' `socket*` handlers add, update or drop the object without refetching. Store-wide handlers are bound in `withSocketConnection/`; a component that needs a push only while mounted subscribes through `SocketContext` and unsubscribes on unmount.

### Map

One Mapbox instance, created by `EarthRangerMap/`, is shared through `MapContext`. Register sources and layers with `useMapSources` / `useMapLayers`, which add and remove them with the component, and keep their ids in `SOURCE_IDS` / `LAYER_IDS`. A layer that opens something when clicked is also registered in `isClickableLayerId` (`utils/map-handlers.js`), or a spatial feature line beneath it takes the click as well.

### Atlas Tools

`AtlasTools/` serves the tools to the Otus frame as an MCP server over `postMessage`, with a new session and `initialize` handshake each time the frame connects, and announces them in the connect message that carries the Atlas token, as `atlas_tools` with the contract's version and tool names, beside the client's own `client_version`. `tools.json` is the contract, which Otus copies as it stands, so a change to it is made in both, and changing a tool's schema means raising its `version`, which a test enforces. Calls run one at a time through one queue, reporting `notifications/progress` when queued and when started; the calls of an Atlas reply share a batch, a newer batch drops an older one's, and batched calls go ahead of those waiting from WebMCP. `handlers/` holds one module per tool, each given a tool context that stops it once its call is given up on. Camera moves are written to the state of the browser history entries, not the URL, and Back or Forward between two such entries puts the camera back.

### Form Schemas

A current (v2) schema is a `{json, ui}` pair: a JSON Schema that validates the values, and a layout of fields, headers and sections. The client fetches it with `pre_render`, so the server fills in the choice lists, and turns both halves into one flat **formElements** map (`utils/form-schemas/`) that `SchemaForm` renders and validates. Legacy v1 event schemas render through `@rjsf`.

### Styling

Colors are the design tokens of `@allenai/design-system`, its `er-legacy` set until the EarthRanger rebrand reaches the app, loaded once as `--er-*` custom properties: semantic `--er-ui-*` tokens and the palette primitives behind them. They resolve at runtime, so Sass color functions cannot read them: `common/styles/_colors.scss` derives shades with `color-mix()` and holds the hover and active steps and the priority and patrol themes. Mapbox cannot read them either, so map paint and drawn images take hex values from `COLOR_TOKENS` in `utils/colors.js`. Libraries with palettes of their own are themed in `common/styles/_bootstrap-theme.scss` and `_vendor-theme.scss`, and react-select through `themeReactSelect`. Colors the server sends, such as a subject's, are drawn as given. The same package supplies the EarthRanger logos and favicon, and the font, Roboto, is self-hosted through `@fontsource-variable/roboto`.

### Feature Flags and Permissions

Three separate gates, often combined on one element:

- **System config flags** (`SYSTEM_CONFIG_FLAGS`, in `state.view.systemConfig`) come from the site's status and say whether a feature exists at all. Most count as on when the server omits them.
- **Preview features** (`PREVIEW_FEATURES`, read with `usePreviewFeature`) roll an unfinished feature out one site at a time, sometimes by switching between two implementations. One the server omits is off.
- **Development feature flags** (`DEVELOPMENT_FEATURE_FLAGS`, read with `useFeatureFlag`) are client-side defaults for work in progress, overridable per user from Settings → General.

Every permission and user-flag check reads the **active user**, the profile while one is active, through `selectors/user/` or the `use<Domain>Permissions` hooks in `hooks/usePermissions/` built on it. Account-level concerns, such as accepting the EULA or switching profiles, read the signed-in account instead. It stays in `state.data.user`, since `/user/me` is read without the profile header, and only `selectors/user/` reads that slice or the profile directly.

### Analytics

Current UIs put a category-scoped tracker on `TrackerContext` at the top of a feature and call `tracker.track(...)` from descendants, so no component names its own category. Older code builds a module-level `trackEventFactory(SOME_CATEGORY)` instead.

## Conventions

The repository favors code that reads the same everywhere. ESLint and Stylelint own a small part of that; everything below is convention they do not enforce, and it is expected in new code and in code you touch. Keep lines under about 120 columns.

### File and Folder Layout

- Every component, hook, helper and error class is a folder with an `index.js`, beside its `index.test.js` and, for a component, its `styles.module.scss`.
- Helpers for a component or its subtree live in a sibling `utils/` folder, one function or hook per subfolder, default-exported under the folder's exact name; shared literals go in `utils/constants.js`.
- **Rule of three:** a helper earns that folder once three call sites need it. At one or two, keep the logic inline or as a module-level helper in the file that uses it. The exception is a large component whose involved logic is worth naming and testing on its own: extract it then, deliberately.
- Utilities shared across the app are flat, domain-named files directly under `src/utils/`.

### Imports

Group imports into blocks separated by a blank line, in this order:

1. External packages, `react` first.
2. SVG icons: `import { ReactComponent as CalendarIcon } from '../common/images/icons/calendar.svg';`
3. Internal non-components: constants, ducks, selectors, hooks, utils, and the module's own `./utils` helpers.
4. Components: app components, subcomponents, and lazily imported ones.
5. `import * as styles from './styles.module.scss';`

Sort each block alphabetically by the first imported binding, not by path. Import with relative paths only. Reach into a package for a single export rather than pulling its barrel: `react-bootstrap/Overlay`, `lodash/omit`.

### Declarations and Naming

- Arrow functions everywhere.
- Module-level constants in `SCREAMING_SNAKE_CASE` above the component. Anything a test needs to reach is exported inline; there is exactly one default export, at the bottom of the file.
- An empty array, object or set used as a default or a fallback is a module-level `EMPTY_*` constant, so selectors and hooks keep referential equality across calls.
- Names are verbose and explicit over short and obscure.
- Collections are plural, and iterating one names its parameter that same word in the singular: `events.some((event) => event.id === eventId)`. A second parameter of the same kind takes an `other` prefix (`(timeRange, otherTimeRange)`).
- Booleans start with `is`/`has`/`can`/`should`; refs end in `Ref`; setters start with `set`. Handlers and handler props are `on` plus the event they handle, while a function that performs an action keeps its verb (`closeMenu`).
- Selectors start with `select`, and whatever takes their value drops it: `selectPatrolTypes` gives `patrolTypes`, in `useSelector` reads and `createSelector` result functions alike.
- Avoid a variable read only once. Prefer the readable one-liner, and introduce the variable only when its name is what makes the code readable.
- Avoid destructuring anywhere but a component signature or a hook's result (`const { t } = useTranslation(…)`): `leg.startTime` keeps the origin of the value visible, while `const { startTime } = leg;` and `.map(({ id }) => id)` hide it. A constants object unpacks at module level too, where the origin is already in the line: `const { ACTIVE, DONE } = PATROL_UI_STATES;`.
- Reach for `?.` and `??` when a value may be absent. `||` is for a genuine falsy check, not a stand-in for them.
- Fields sent to or read from DAS keep the names DAS defines, snake_case included, since nothing maps them; see API Layer.
- Mapping a domain value to a result is a `SCREAMING_SNAKE_CASE` lookup object, not a chain of `if`s: `STATES_BY_PATROL_STATE`, `PRIORITY_COLOR_MAP`. Name it `X_BY_Y` when keyed by a domain value, `X_MAP` otherwise. Reducers keep their `switch`.
- Conditions read positively. A single branch wraps its logic rather than guarding with a bare `return;`; an early return that yields a value is fine.

### Alphabetical Ordering

Sort alphabetically, so diffs stay small and merge conflicts stay rare:

- object literal keys — action objects (`{ payload, type }`), reducer state, option objects, configuration, fixtures;
- JSX props, `aria-*` included, with `{...otherProps}` last;
- destructured props in a component signature, and named import bindings;
- declarations within each group of a component body, by the name they bind;
- translation JSON keys, case-insensitively, nested and flat interleaved;
- CSS declarations within a rule.

Function parameters follow the call's own logic, not the alphabet.

### Component Structure

- Functional components with hooks. No PropTypes.
- For basic elements, such as buttons or inputs, prefer styled native HTML over `react-bootstrap`.
- Props destructured in the signature with defaults inline. `ref` is a plain prop. A component that wraps a DOM element collects the rest into `...otherProps` and spreads it last onto the root element.
- Body order, groups separated by a blank line: library hooks (`useDispatch`, `useTranslation`, router hooks), app hooks, `useSelector` calls, `useContext`, `useRef`, `useId`, `useState`, derived variables, `useMemo`, handlers, `useEffect`, then the returned JSX.
- Memoize only when it pays: for a dependency array, for a genuinely expensive computation, or for the props of a `memo` boundary you checked actually bails. Never to spare a field or two a re-render. In practice that makes the presentational children of a stateful container good `memo` candidates, and the container itself a poor one.
- Return JSX bare — `return <Popover …>;`, never wrapped in parentheses. A component with nothing to show returns `null` from an early return.
- Render conditionally with `&&`; a ternary only when both branches render something.
- Compose a className as a template literal with the module's own class first and each modifier as `condition ? styles.modifier : ''`.
- JSX: a blank line between sibling elements at the same indentation level, one-line inline arrows for trivial handlers, a local `render*` helper for JSX rendered in more than one place, and `type="button"` on every button.
- A `data-testid` is named `<componentName>-<element>` (`timeSlider-wrapper`).

### Redux

- A duck is laid out in this order under `// Actions`, `// Action creators` and `// Reducer` banner comments: URL and tuning constants, action type constants, action creators, `INITIAL_STATE`, the reducer, default export. A domain holding several slices exports its reducers named instead, one `INITIAL_*_STATE` and reducer pair each.
- Action types are namespaced strings in `SCREAMING_SNAKE_CASE` (`'USER_CONTENT.SET_CHUNKED_UPLOAD_STATUS'`) and are exported, as are the API URL constants and `INITIAL_STATE`, so tests can mock and assert against them.
- Action creators return `{ payload, type }`; thunks are `(args) => (dispatch, getState) => …` and use `async`/`await` rather than promise chains.
- An action creator's name is the verb it performs: `fetch*`, `create*`, `update*`, `set*`, `add*`, `remove*`, `clear*`, `toggle*`, `show*`/`hide*`. A handler for a server push is `socket*`.
- A failed request is caught and logged with `console.warn` and a message naming the operation. Never `console.error` or `console.log`.
- Reducers are a `switch` returning new state.
- Selectors live under `src/selectors/{domain}/`: unexported input selectors and plain helpers at the top, then exported `createSelector` selectors. Parametrized selectors take the parameter as a second input, `(_, eventTypeId) => eventTypeId`.
- `createSelector` takes its inputs as an array on its own line and the result function last.

### Styling

- Component-specific styles go in a co-located `styles.module.scss`; global partials live in `src/common/styles/`; a subtree that repeats a pattern across its components keeps its own `_shared.scss` of mixins at its root.
- Pull layout breakpoints and mixins from those partials with `@use`; never hard-code a value that already exists as a variable.
- Colors are design tokens, never literals: `var(--er-*)` wherever a color ends up in CSS, from Sass or JS, and `COLOR_TOKENS` only for Mapbox. Prefer a semantic `--er-ui-*` token to a palette primitive. Theme a library through its own variables or theme API, never from a component.
- Class names name the element's role inside the component rather than how it looks: `.menuItemOption`, `.legTableWrapper`, `.titleBarMain`.
- Nest selectors to mirror the component's own DOM structure; keep media queries at the end of the block they modify.
- Sizes, spacing and radii in `rem`. `px` is for hairlines only — borders, outlines and shadows.
- Derive hover, active and disabled shades with the helpers and steps of `_colors.scss`; never introduce a second color.
- Anything interactive styles `:focus-visible`, not only `:hover`, with the app's one focus indicator: the mixins of `common/styles/_focus.scss`. Never remove the focus outline without drawing another in its place.

### Internationalization

- Translation files live under `public/locales/{locale}/`, one JSON file per UI namespace. Within a namespace, give each top-level component its own key, named after the component, and nest a child's key under its parent's when that child is a subcomponent below the parent folder.
- Read strings with `useTranslation('<namespace>', { keyPrefix: '<path>' })`, where the key prefix mirrors the component's position in the folder tree. Outside components, use `i18next.getFixedT(null, '<namespace>', '<keyPrefix>')`. A second prefix in the same component is aliased (`{ t: tStatusPill }`).
- Key names describe the element and its role, ending in the role noun — `Label`, `Title`, `Message`, `Placeholder`, `Tooltip`: `closeButtonLabel`, `resultsTableCaption`, `speedMenuOptionLabel`.
- Interpolate with `{{name}}`, and let i18next pluralize through `_one` / `_other` keys rather than branching on a count in the component.
- Call `t` inline where the string is used rather than holding its result in a variable, even when that repeats the call.
- Every user-facing string, including `aria-label` and `title` text, goes through i18n and is added to **every** locale, properly translated — never copied from English.
- Match the wording a locale already carries: one term per domain noun across a namespace, one regional variant and one level of formality per locale, and the same value for a message that already exists under another key.

### Analytics

- Track with the `tracker` from `TrackerContext`, called as `tracker.track(action, label)`.
- The action is a readable sentence describing what the user did, of at most 40 characters: GA4 drops longer event names. Variable data goes in the label, never in the action.

### Comments

Comment only what the code cannot say — a non-obvious *why*, a caveat, an external reference. If naming and structure can carry it, no comment is written. Anything that restates what the code does is noise, and most code needs none at all.

- **One line, one reason.** Take a second line only when the first cannot carry the reason, never a third, and cut any sentence that argues the same point again. `//` only (`{/* */}` in JSX), each line at most 80 columns, however wide the code nearby.
- **Directly above the line it explains**, as a full sentence ending in a period. A comment above a function is for a caveat that governs the whole of it, never a summary of what it does — if a function needs that summary, its name is wrong or it is doing too much.
- A comment that disables a linter, such as `eslint-disable`, always carries the reason it is there.
- A `TODO` is only for a blocker outside this repository, and says what it is waiting on. Otherwise, never leave working notes behind: no narrating the change (`// now using X instead of Y`, `// this fixes the bug`), no ticket numbers, no references to PRs, plans or conversations. The diff and the commit message are for that.
- A file adapted from external docs links its source at the top.
- None at all in component stylesheets or test files, even for the subtle case. Test intent goes in the names of the tests and their `describe` blocks: rename or split instead. Why production code is surprising belongs in the production file.

### Accessibility

- **WCAG 2.1 AA** compliance.
- Prefer **semantic HTML** over custom abstractions, and use **ARIA only when native semantics are insufficient**.
- Every interactive element is reachable and operable by keyboard, with a visible focus state and correct roles, names and states.
- A custom widget, such as a menu, popover or listbox, owns its keyboard model (arrows, Home/End, Escape, Tab) and returns focus to its trigger when it closes.
- Generate element ids with `useId`; mark decorative icons `aria-hidden`.

### Testing

- Stack: Jest with `jest-fixed-jsdom`, React Testing Library, `user-event`, `jest-dom`, MSW.
- A test sits beside the module it covers, named after it: `index.test.js`. Imports follow the app's block order, with the module under test imported last in its own block as `from './'`, followed by the file's `jest.mock` calls.
- `describe('<path>')`, where the path mirrors the folder chain joined by ` - `. Top-level components use just their name. Nest a `describe` per exported function when a module exports several.
- `test('<third person present tense>')`: "shows the…", "does not render…", "updates the lock map setting when the user interacts with its checkbox".
- Set mutable fixtures and handler mocks in `beforeEach`. Then declare a local render helper — `renderGeneralFieldSet`, `renderStatusSelect` — that wraps the component in whatever providers it needs and accepts prop and store overrides, plus small query helpers where a query repeats.
- `render` and `screen` come from `src/test-utils`; pass `initialEntries` when the component reads the URL. Supply Redux state with `mockStore` from `src/__test-helpers/MockStore` and reuse the fixtures in `src/__test-helpers/`.
- Drive interactions with `userEvent`, and `await` every call. Query with `getByRole` and the accessible name, and with `getByTestId` only where no accessible query reaches the element.
- Assert through the `jest-dom` matchers — `toBeVisible`, `toBeInTheDocument`, `toHaveAttribute`, `toHaveTextContent`, `toHaveClass` — and on dispatched actions, rather than reading DOM properties by hand.
- Mock a duck by spreading `jest.requireActual` and replacing only the action creators used, and give thunks `mockImplementation(() => () => {})`.
- Mock HTTP with MSW: build the `setupServer` handlers from the duck's exported URL constants and wire `server.listen` / `resetHandlers` / `close`. Provide the map with `createMapMock` through `MapContext.Provider`, and analytics with a `TrackerContext` value whose `track` is a `jest.fn()`.
- A test that would have passed before your change is not a regression guard. Check that each new test fails against the old behavior.

## Workflow

### Commands

- `yarn start`: the Vite dev server on port 9000, against the development backend at https://root.dev.pamdas.org. Each developer configures it in `.env.development`.
- `yarn build`: the production bundle, then the service worker.
- `yarn test <path-or-pattern>`: Jest. It pins `TZ=UTC`; a bare `jest` invocation will fail datetime tests on any other machine timezone.
- `yarn format`: ESLint, then Stylelint, with fixes, over the whole repository.
- `yarn check-i18n-files-version`: checks that the translation cache version was bumped.

### Deployment

The image builds with `yarn build` and serves through nginx. GitHub Actions run the workflows in `.github/workflows/`:

- **Pull requests:** the tests and the translation cache version check, then, once the PR has the `deploy` label, a preview environment at `https://<branch>.dev.pamdas.org`, removed nightly once stale.
- **`develop`:** the `er-dev` cluster and the legacy `develop` site.
- **`release-*` branches:** stage, then each production cluster behind its own approval, and the legacy single-tenant sites in batches.

### Scope

Follow the boy scout rule: leave a file you touch better than you found it. That rule has a boundary — improvements stay inside the files the task already takes you to. Do not open a neighboring file to tidy it, and do not widen a fix into a refactor.

Older code that departs from these conventions is neither migrated nor copied: match this file, not the file you are reading.

### The Polish Pass

Before you call the work done, reread what you wrote — every changed hunk, not from memory — and improve it. This is judgment, not a lint step. Go through these in order, and fix what you find:

1. **Correctness.** What input makes this wrong? Empty collections, absent dates, a patrol with no legs, a subject with no position, a failed DAS request.
2. **Readability.** Would a reviewer understand this without asking? Better names beat more code, and more code beats a comment explaining a bad name.
3. **Conventions.** Reread against the sections above — ordering, imports, component body order, naming. Drift here is the most common review comment.
4. **Cost.** Work repeated per render or per item, a `useMemo` that guards nothing, a memo boundary that never bails, a listener never removed, a selector that rebuilds an array each call.
5. **Semantics and accessibility.** Native element over a div, keyboard path, focus after the interaction, roles and names a screen reader will announce.
6. **Translations.** Every new string through i18n and in every locale, genuinely translated, and matching the wording those locales already use.
7. **Comments.** Delete each one that says what the code says, and shorten every two-line comment that one line would carry. Keep only the *why*.
8. **Tests.** Cover the behavior you changed, at the level the change lives at.

### Before You Commit

- Run `yarn format`, and fix every problem you introduced.
- Run `yarn test` over the areas you changed and make sure they pass.
- If you changed the global menu's labels or order, say so in the PR: the Help Center menu article and training must change with it.
- If you changed anything under `public/locales/`, bump `I18N_FILES_VERSION` in `src/i18n.js` above develop's and verify with `yarn check-i18n-files-version`.
- Update this file only under the terms in **Maintaining This File**.

### Reviewing a Pull Request

Run the Polish Pass over the diff, and check as well:

- **Correctness.** The change does what the PR description and its ticket, if there is one, say it does, and follows the business rules in the Product section for every domain it touches. It works as the user expects, handles failed requests and invalid input, and introduces no bug or regression on the paths it touches.
- **Code quality.** The code follows the Conventions above, and is clean, readable, simple and elegant. Dead code is removed, and touched code is brought up to standard under the boy scout rule, within the bounds set in Scope.
- **Performance.** React does no needless work: no avoidable re-renders or effects, and every memo is justified and correct. Requests to DAS are not duplicated, over-fetched, made one after another where they could run in parallel, or made for data the app already holds. State lives at the right level, such as the URL, a store, a component or a context, without copies to keep in sync. Algorithms fit the data: no brute force or needless nested loops, and a lookup map or set wherever repeated searches through an array would do.
- **Accessibility.** The UI meets WCAG 2.1 AA. The HTML is valid and semantic, native elements come before ARIA, and ARIA, where needed, is correct and minimal. Every interactive element can be reached and operated by keyboard, with focus managed on purpose.
- **Tests.** Every change is fully covered. Each test asserts behavior and is named for its scenario and expectation, and a regression test fails without the fix.
