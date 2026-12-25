import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/api/app_error.dart';
import 'package:patient_app/src/app/doctors.dart';
import 'package:patient_app/src/app/session.dart';
import 'package:patient_app/src/data/doctors/doctors.dart';

/// What the search screen is at.
enum SearchMode {
  /// Nothing is searched for.
  start,

  /// A name is being typed: quick answers below it.
  typing,

  /// The answers, with the filters above.
  results,
}

/// What is searched for, by name and place.
@immutable
class SearchFor {
  /// Anything, unless said.
  const new({this.text = '', this.city, this.area, this.specialty});

  /// Of a doctor or a clinic; the server forgives spelling.
  final String text;

  /// The city's id.
  final String? city;

  /// The area's id, of [city].
  final String? area;

  /// What they treat.
  final Specialty? specialty;

  /// The same with another [text].
  SearchFor named(String text) =>
      SearchFor(text: text, city: city, area: area, specialty: specialty);

  /// The same in another [city], anywhere in it.
  SearchFor inCity(String? city) =>
      SearchFor(text: text, city: city, specialty: specialty);

  /// The same in another [area].
  SearchFor inArea(String? area) =>
      SearchFor(text: text, city: city, area: area, specialty: specialty);

  /// The same of another [specialty].
  SearchFor of(Specialty? specialty) =>
      SearchFor(text: text, city: city, area: area, specialty: specialty);
}

/// The search as it stands.
@immutable
class SearchState {
  /// At [mode].
  const new({
    this.mode = SearchMode.start,
    this.wanted = const SearchFor(),
    this.found,
    this.error,
    this.loading = false,
    this.adding = false,
  });

  /// Where.
  final SearchMode mode;

  /// For what.
  final SearchFor wanted;

  /// The last answer; of an earlier word while [loading].
  final SearchFound? found;

  /// Why there is none.
  final AppError? error;

  /// Whether an answer is awaited.
  final bool loading;

  /// Whether the next page is.
  final bool adding;
}

/// «بحث». What was searched for stays while the app is open.
final searchProvider = NotifierProvider<Search, SearchState>(Search.new);

/// See [searchProvider].
class Search extends Notifier<SearchState> {
  /// How long nothing is typed before it is asked for.
  static const pause = Duration(milliseconds: 400);

  Timer? _soon;
  Object _run = Object();

  @override
  SearchState build() {
    ref.watch(sessionsEndedProvider);
    ref.onDispose(() => _soon?.cancel());
    return const SearchState();
  }

  /// The name so far is [text].
  void typed(String text) {
    _soon?.cancel();
    final wanted = state.wanted.named(text.trim());
    if (wanted.text == state.wanted.text) return;
    _run = Object();
    if (wanted.text.isEmpty && state.mode != SearchMode.results) {
      state = const SearchState();
      return;
    }
    state = SearchState(
      mode: wanted.text.isEmpty ? SearchMode.results : SearchMode.typing,
      wanted: wanted,
      found: state.found,
      loading: true,
    );
    _soon = Timer(pause, () => unawaited(_ask()));
  }

  /// Shows the answers to what is typed.
  Future<void> submit() => look(state.wanted);

  /// Searches for [wanted].
  Future<void> look(SearchFor wanted) {
    _soon?.cancel();
    state = SearchState(
      mode: SearchMode.results,
      wanted: wanted,
      loading: true,
    );
    return _ask();
  }

  /// Back to nothing.
  void clear() {
    _soon?.cancel();
    _run = Object();
    state = const SearchState();
  }

  Future<SearchFound> _search({String? cursor}) {
    final SearchFor(:text, :city, :area, :specialty) = state.wanted;
    return ref
        .read(doctorsRepositoryProvider)
        .search(
          text: text,
          city: city,
          area: area,
          specialty: specialty,
          cursor: cursor,
        );
  }

  Future<void> _ask() async {
    final run = _run = Object();
    SearchFound? found;
    AppError? error;
    try {
      found = await _search();
    } on Object catch (thrown) {
      error = AppError.from(thrown);
    }
    if (!ref.mounted || !identical(run, _run)) return;
    state = SearchState(
      mode: state.mode,
      wanted: state.wanted,
      found: found,
      error: error,
    );
  }

  /// The next page, below what is shown.
  Future<void> more() async {
    final shown = state.found;
    final cursor = shown?.cursor;
    if (shown == null || cursor == null || state.adding) return;
    final run = _run;
    state = SearchState(
      mode: state.mode,
      wanted: state.wanted,
      found: shown,
      adding: true,
    );
    try {
      final next = await _search(cursor: cursor);
      if (!ref.mounted || !identical(run, _run)) return;
      state = SearchState(
        mode: state.mode,
        wanted: state.wanted,
        found: shown.followedBy(next),
      );
    } on Object {
      if (ref.mounted && identical(run, _run)) {
        state = SearchState(
          mode: state.mode,
          wanted: state.wanted,
          found: shown,
        );
      }
      rethrow;
    }
  }
}
