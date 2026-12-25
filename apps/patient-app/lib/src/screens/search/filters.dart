import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/app/doctors.dart';
import 'package:patient_app/src/app/search.dart';
import 'package:patient_app/src/data/doctors/doctors.dart';
import 'package:patient_app/src/screens/doctor/doctor_words.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/sheets.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// The city, the specialty and the area a search is narrowed to.
class SearchFilters extends ConsumerWidget {
  /// Of [wanted].
  const new({required this.wanted, required this.onChanged, super.key});

  /// What is searched for.
  final SearchFor wanted;

  /// Something else is.
  final ValueChanged<SearchFor> onChanged;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final words = context.words;
    final places = ref.watch(placesProvider).value;
    if (places == null) return const SizedBox.shrink();
    final city = places.cities.where((c) => c.id == wanted.city).firstOrNull;
    final area = city?.areas.where((a) => a.id == wanted.area).firstOrNull;
    final specialty = wanted.specialty;
    return ButtonRow(
      children: [
        ShifaButton(
          label: city?.name ?? words.patientAppSearchAllCities,
          onPressed: () => _choose<String?>(
            context,
            title: words.patientAppSearchCity,
            chosen: city?.id,
            choices: [
              (null, words.patientAppSearchAllCities),
              for (final city in places.cities) (city.id, city.name),
            ],
            then: (id) => onChanged(wanted.inCity(id)),
          ),
        ),
        ShifaButton(
          label: specialty == null
              ? words.patientAppSearchAllSpecialties
              : words.specialtyName(specialty),
          onPressed: () => _choose<Specialty?>(
            context,
            title: words.patientAppSearchSpecialty,
            chosen: specialty,
            choices: [
              (null, words.patientAppSearchAllSpecialties),
              for (final one in places.specialties)
                (one, words.specialtyName(one)),
            ],
            then: (one) => onChanged(wanted.of(one)),
          ),
        ),
        // The areas are a city's.
        if (city != null && city.areas.isNotEmpty)
          ShifaButton(
            label: area?.name ?? words.patientAppSearchAllAreas,
            onPressed: () => _choose<String?>(
              context,
              title: words.patientAppSearchAreaIn(city: city.name),
              chosen: area?.id,
              choices: [
                (null, words.patientAppSearchAllAreas),
                for (final area in city.areas) (area.id, area.name),
              ],
              then: (id) => onChanged(wanted.inArea(id)),
            ),
          ),
      ],
    );
  }

  static Future<void> _choose<T>(
    BuildContext context, {
    required String title,
    required T chosen,
    required List<(T, String)> choices,
    required ValueChanged<T> then,
  }) async {
    final now = ValueNotifier(chosen);
    final navigator = Navigator.of(context);
    final shown = await showShifaBottomSheet<bool>(
      context,
      title: title,
      closeLabel: context.words.patientAppClose,
      actions: [
        MainButton(
          context.words.patientAppSearchShow,
          () => navigator.pop(true),
        ),
      ],
      builder: (context) => ValueListenableBuilder(
        valueListenable: now,
        builder: (context, selected, _) => SheetBody(
          children: [
            for (final (value, label) in choices)
              ShifaOption(
                title: label,
                selected: value == selected,
                onSelected: () => now.value = value,
              ),
          ],
        ),
      ),
    );
    if (shown ?? false) then(now.value);
  }
}
