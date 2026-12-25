import 'dart:async';

import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/api/app_error.dart';
import 'package:patient_app/src/app/connection_state.dart';
import 'package:patient_app/src/app/doctors.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/app/search.dart';
import 'package:patient_app/src/app/session.dart';
import 'package:patient_app/src/data/doctors/doctors.dart';
import 'package:patient_app/src/screens/doctor/doctor_parts.dart';
import 'package:patient_app/src/screens/doctor/doctor_words.dart';
import 'package:patient_app/src/screens/loaded_view.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/pressing.dart';
import 'package:patient_app/src/screens/search/filters.dart';
import 'package:patient_app/src/screens/shell/bell.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// «بحث»: doctors and clinics by name, place and specialty (board
/// `A11bSearch`). Open without an account too.
class SearchScreen extends ConsumerStatefulWidget {
  /// The third tab.
  const new({super.key});

  @override
  ConsumerState<SearchScreen> createState() => _SearchScreenState();
}

class _SearchScreenState extends ConsumerState<SearchScreen> with Pressing {
  final _text = TextEditingController();

  Search get _search => ref.read(searchProvider.notifier);

  @override
  void initState() {
    super.initState();
    _text.text = ref.read(searchProvider).wanted.text;
  }

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  void _look(SearchFor wanted) {
    _text.text = wanted.text;
    unawaited(_search.look(wanted));
  }

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final state = ref.watch(searchProvider);
    // Asked for from another screen, while this tab was made already.
    ref.listen(searchProvider.select((state) => state.wanted.text), (_, text) {
      if (_text.text.trim() != text) _text.text = text;
    });
    final session = ref.watch(sessionProvider);
    final guest = session != SessionState.open;
    final offline = !ref.watch(onlineProvider);
    final start = state.mode == SearchMode.start;
    return AppPage(
      title: words.patientAppTabSearch,
      root: !guest,
      fallback: Routes.welcome,
      // What was found, not what lies under it, is what back leaves first.
      onBack: guest && !start
          ? () {
              _text.clear();
              _search.clear();
            }
          : null,
      actions: [if (!guest) const InboxBell()],
      lazy: state.mode == SearchMode.results,
      foot: [
        if (guest)
          MainButton.second(
            words.patientAppSignInWithPhone,
            () => context.push(Routes.startPrivacy),
          ),
      ],
      children: offline && state.found == null
          ? [_offline()]
          : [
              ShifaTextField(
                label: words.patientAppSearchLabel,
                placeholder: words.patientAppSearchHint,
                controller: _text,
                glyph: ShifaGlyphs.search,
                textInputAction: TextInputAction.search,
                onChanged: _search.typed,
                onSubmitted: (_) => unawaited(_search.submit()),
              ),
              ...switch (state.mode) {
                SearchMode.start => _start(guest: guest),
                SearchMode.typing => _typing(state),
                SearchMode.results => _results(state),
              },
            ],
    );
  }

  Widget _offline() {
    final words = context.words;
    return ShifaEmptyState(
      glyph: ShifaGlyphs.offline,
      title: words.patientAppSearchOfflineTitle,
      text: words.patientAppSearchOfflineText,
      action: ShifaButton(
        label: words.patientAppRetry,
        variant: ShifaButtonVariant.primary,
        onPressed: () {
          ref
            ..invalidate(nearestDoctorsProvider)
            ..read(placesProvider.notifier).refresh().ignore();
          unawaited(_search.submit());
        },
      ),
    );
  }

  List<Widget> _start({required bool guest}) {
    final words = context.words;
    final places = ref.watch(placesProvider).value;
    final kept = ref.watch(favouritesProvider).value?.items ?? const [];
    return [
      if (guest) Say.quiet(words.patientAppSearchGuest),
      if (kept.isNotEmpty)
        Stacked(
          children: [
            Say.heading(words.patientAppFavourites),
            for (final favourite in kept.take(3)) FavouriteCard(favourite),
            if (kept.length > 3)
              ButtonRow(
                children: [
                  ShifaButton(
                    label: words.patientAppFavouritesAll,
                    variant: ShifaButtonVariant.ghost,
                    onPressed: () => unawaited(context.push(Routes.favourites)),
                  ),
                ],
              ),
          ],
        ),
      if (places != null && places.specialties.isNotEmpty)
        Stacked(
          children: [
            Say.heading(words.patientAppSearchSpecialties),
            ButtonRow(
              children: [
                for (final specialty in places.specialties)
                  ShifaButton(
                    label: words.specialtyName(specialty),
                    onPressed: () => _look(SearchFor(specialty: specialty)),
                  ),
              ],
            ),
          ],
        ),
      // Without favourites the page would be bare.
      if (kept.isEmpty) const _Nearest(),
    ];
  }

  List<Widget> _typing(SearchState state) {
    final words = context.words;
    final found = state.found;
    if (state.error case final error? when found == null) {
      return [FailedNotice(error: error, onRetry: _search.submit)];
    }
    if (found == null) return const [Shapes(count: 1)];
    if (found.doctors.isEmpty && found.clinics.isEmpty) {
      return state.loading ? const [Shapes(count: 1)] : [_none(state)];
    }
    return [
      ShifaRowList(
        rows: [
          for (final doctor in found.doctors.take(6))
            ShifaRow(
              title: doctor.name,
              subtitle: [
                words.specialtyName(doctor.specialty),
                doctor.clinic,
              ].where((part) => part.isNotEmpty).join(' · '),
              leading: ShifaAvatar(name: doctor.name, decorative: true),
              onPressed: () =>
                  context.push(Routes.doctor(doctor.address, doctor.slug)),
            ),
          for (final clinic in found.clinics.take(3)) _clinic(clinic),
        ],
      ),
    ];
  }

  ShifaRow _clinic(FoundClinic clinic) => ShifaRow(
    title: clinic.name,
    subtitle: clinic.area ?? context.words.patientAppSearchClinic,
    leading: const ShifaIconBox(ShifaGlyphs.buildings),
    onPressed: () => context.push(Routes.clinic(clinic.address)),
  );

  List<Widget> _results(SearchState state) {
    final words = context.words;
    final found = state.found;
    return [
      SearchFilters(wanted: state.wanted, onChanged: _look),
      if (found == null)
        if (state.error case final error? when !state.loading)
          FailedNotice(error: error, onRetry: _search.submit)
        else
          const Shapes()
      else if (found.doctors.isEmpty && found.clinics.isEmpty)
        _none(state)
      else ...[
        if (found.clinics.isNotEmpty)
          ShifaRowList(rows: [for (final c in found.clinics) _clinic(c)]),
        Stacked(
          gap: context.shifa.spacing.space1,
          children: [
            Say.strong(words.patientAppSearchCount(count: found.total)),
            if (found.total > 1) Say.small(words.patientAppSearchOrder),
          ],
        ),
        for (final doctor in found.doctors) DoctorCard(doctor),
        if (found.cursor != null)
          MainButton.second(
            words.patientAppSearchMore,
            () => press(_search.more),
            busy: state.adding,
          ),
      ],
    ];
  }

  Widget _none(SearchState state) {
    final words = context.words;
    final SearchState(:wanted) = state;
    final city = ref
        .read(placesProvider)
        .value
        ?.cities
        .where((city) => city.id == wanted.city)
        .firstOrNull;
    return Stacked(
      children: [
        ShifaEmptyState(
          glyph: ShifaGlyphs.search,
          title: wanted.text.isEmpty
              ? words.patientAppSearchNoneChoice
              : city == null
              ? words.patientAppSearchNone
              : words.patientAppSearchNoneIn(city: city.name),
          text: words.patientAppSearchNoneText,
        ),
        if (wanted.city != null)
          MainButton(
            words.patientAppSearchEverywhere,
            () => _look(wanted.inCity(null)),
          ),
        MainButton.light(words.patientAppSearchClear, () {
          _text.clear();
          _search.clear();
        }),
      ],
    );
  }
}

class _Nearest extends ConsumerWidget {
  const new();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final doctors = ref.watch(nearestDoctorsProvider);
    if (doctors.value case final doctors?) {
      return Stacked(
        children: [for (final doctor in doctors.take(5)) DoctorCard(doctor)],
      );
    }
    if (doctors.error case final error? when !doctors.isLoading) {
      return FailedNotice(
        error: AppError.from(error),
        onRetry: () async =>
            ref.refresh(nearestDoctorsProvider.future).ignore(),
      );
    }
    return const Shapes();
  }
}

/// A doctor the account keeps: as the search shows them, or that the page is
/// gone.
class FavouriteCard extends ConsumerWidget {
  /// The card of [favourite].
  const new(this.favourite, {super.key});

  /// Whose.
  final Favourite favourite;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    if (favourite.doctor case final doctor?) return DoctorCard(doctor);
    return ShifaDoctorCard(
      name: favourite.name,
      specialty: '',
      place: favourite.clinic,
      next: context.words.patientAppFavouriteGone,
      favourite: true,
      onFavourite: (_) => unawaited(
        KeepDoctor(context, ref)(
          favourite.address,
          favourite.slug,
          favourite.name,
          on: false,
        ),
      ),
    );
  }
}

/// «المفضلة», all of them.
class FavouritesScreen extends ConsumerWidget {
  /// The doctors the account keeps.
  const new({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final words = context.words;
    return LoadedPage<Favourites>(
      title: words.patientAppFavourites,
      fallback: Routes.search,
      loaded: ref.watch(favouritesProvider),
      onRetry: ref.read(favouritesProvider.notifier).refresh,
      builder: (context, kept) => AppPage(
        title: words.patientAppFavourites,
        fallback: Routes.search,
        lazy: true,
        children: [
          if (kept.items.isEmpty)
            ShifaEmptyState(
              glyph: ShifaGlyphs.heart,
              title: words.patientAppFavouritesNone,
              text: words.patientAppFavouritesNoneText,
            )
          else
            for (final favourite in kept.items) FavouriteCard(favourite),
        ],
      ),
    );
  }
}
