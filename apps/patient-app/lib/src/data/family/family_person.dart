import 'package:api_client_dart/api_client_dart.dart' as api;
import 'package:flutter/foundation.dart';
import 'package:patient_app/src/core/clinic_time.dart';

/// What the holder calls a person of the account.
enum Relation {
  /// The holder.
  self,

  /// A son or daughter.
  child,

  /// A father or mother.
  parent,

  /// A husband or wife.
  spouse,

  /// A brother or sister.
  sibling,

  /// Another relative.
  other,
}

/// Whether a chart's medical file opens on this phone.
enum FileAccess {
  /// Its papers are readable here.
  open,

  /// Closed until its owner agrees.
  needsConsent,

  /// Closed; never why or by whom (criterion 39).
  closed,
}

/// Why a file is open.
enum FileReason {
  /// The holder's own.
  holder,

  /// A child under 18.
  child,

  /// Its owner agreed.
  consent,
}

/// A name in its three parts.
@immutable
class NameParts {
  /// [given], [father] and [family].
  const new({required this.given, required this.family, this.father});

  /// The first name.
  final String given;

  /// The father's name.
  final String? father;

  /// The family's name.
  final String family;

  /// All of it.
  String get full =>
      [given, father, family].nonNulls.where((p) => p.isNotEmpty).join(' ');
}

/// A person's chart in one clinic, linked to the account.
@immutable
class ClinicLink {
  /// The link [id].
  const new({
    required this.id,
    required this.clinicId,
    required this.clinicName,
    required this.since,
    required this.file,
    this.clinicPhone,
    this.reason,
    this.consentAt,
  });

  /// From the server's model.
  factory of(api.ChartLink link) => ClinicLink(
    id: link.id,
    clinicId: link.clinic.id,
    clinicName: link.clinic.name,
    clinicPhone: link.clinic.phone,
    since: link.since,
    file: switch (link.file) {
      api.ChartFile.open => FileAccess.open,
      api.ChartFile.needsConsent => FileAccess.needsConsent,
      api.ChartFile.closed => FileAccess.closed,
    },
    reason: switch (link.why) {
      api.ChartFileWhy.holder => FileReason.holder,
      api.ChartFileWhy.child => FileReason.child,
      api.ChartFileWhy.consent => FileReason.consent,
      null => null,
    },
    consentAt: link.consentAt,
  );

  /// Its id.
  final String id;

  /// The clinic's id.
  final String clinicId;

  /// The clinic's name.
  final String clinicName;

  /// Where the clinic answers.
  final String? clinicPhone;

  /// Linked since.
  final DateTime since;

  /// Whether the medical file is open.
  final FileAccess file;

  /// Why it is open; null while it is not.
  final FileReason? reason;

  /// When its owner agreed.
  final DateTime? consentAt;
}

/// Someone this account books for: the holder or one of the family.
@immutable
class FamilyPerson {
  /// The person [id].
  const new({
    required this.id,
    required this.name,
    required this.female,
    required this.birthDate,
    required this.relation,
    required this.version,
    this.birthDateEstimated = false,
    this.isHolder = false,
    this.minor = false,
    this.turns18On,
    this.links = const [],
    this.appointments = 0,
  });

  /// From the server's model.
  factory of(api.AccountPerson person) => FamilyPerson(
    id: person.id,
    name: NameParts(
      given: person.name.given,
      father: person.name.father,
      family: person.name.family,
    ),
    female: person.sex == api.Sex.female,
    birthDate: DateTime.parse('${person.birthDate}T00:00:00Z'),
    birthDateEstimated: person.birthDateEstimated,
    relation: relationOf(person.relation),
    isHolder: person.isHolder,
    minor: person.minor,
    turns18On: switch (person.turns18On) {
      final day? => DateTime.parse('${day}T00:00:00Z'),
      null => null,
    },
    links: [for (final link in person.links) ClinicLink.of(link)],
    appointments: person.appointments,
    version: person.version,
  );

  /// Their id.
  final String id;

  /// Their name.
  final NameParts name;

  /// Whether a woman or a girl: Arabic says most things about her otherwise.
  final bool female;

  /// The day of birth; only its date is meant.
  final DateTime birthDate;

  /// Worked out from an age: the age is shown, not the day.
  final bool birthDateEstimated;

  /// What the holder calls them.
  final Relation relation;

  /// Whether they are the account's holder.
  final bool isHolder;

  /// Under 18, by the narrowest of their charts.
  final bool minor;

  /// Their 18th birthday, from 30 days before it.
  final DateTime? turns18On;

  /// Their charts.
  final List<ClinicLink> links;

  /// Their coming appointments, in every clinic.
  final int appointments;

  /// Sent back with a change.
  final int version;

  /// Whether another adult, whose file only their word opens.
  bool get otherAdult => !isHolder && !minor;

  /// Whether a file of theirs is open here.
  bool get hasOpenFile => links.any((l) => l.file == FileAccess.open);

  /// Whole years at [now].
  int age(DateTime now) {
    final today = clinicTime(now);
    final had =
        today.month > birthDate.month ||
        (today.month == birthDate.month && today.day >= birthDate.day);
    return today.year - birthDate.year - (had ? 0 : 1);
  }
}

/// The people of an account.
@immutable
class Family {
  /// [people], the holder first.
  const new({
    required this.people,
    required this.limit,
    this.failed = const [],
  });

  /// From the server's model.
  factory of(api.PersonList list) => Family(
    people: [
      for (final person in list.items)
        if (person.isHolder) FamilyPerson.of(person),
      for (final person in list.items)
        if (!person.isHolder) FamilyPerson.of(person),
    ],
    limit: list.limit,
    failed: list.unavailable,
  );

  /// Everyone, the holder first.
  final List<FamilyPerson> people;

  /// How many besides the holder.
  final int limit;

  /// Clinics that did not answer: their links are missing here.
  final List<String> failed;

  /// The account's holder; null until they said who they are.
  FamilyPerson? get holder => people.where((p) => p.isHolder).firstOrNull;

  /// Whether nobody more can be added.
  bool get full => people.where((p) => !p.isHolder).length >= limit;

  /// The person [id].
  FamilyPerson? person(String? id) =>
      people.where((p) => p.id == id).firstOrNull;
}

/// The app's word for the server's [relation].
Relation relationOf(api.PersonRelation relation) => switch (relation) {
  api.PersonRelation.self => Relation.self,
  api.PersonRelation.child => Relation.child,
  api.PersonRelation.parent => Relation.parent,
  api.PersonRelation.spouse => Relation.spouse,
  api.PersonRelation.sibling => Relation.sibling,
  api.PersonRelation.other => Relation.other,
};
