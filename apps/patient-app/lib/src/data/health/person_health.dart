import 'package:api_client_dart/api_client_dart.dart' as api;
import 'package:flutter/foundation.dart';
import 'package:patient_app/src/data/store/patient_store.dart';

/// What is asked about a person's health, in the order it is asked.
enum HealthTopic {
  /// What they must not be given.
  allergies,

  /// What they live with.
  chronic,

  /// What they take now.
  medicines,

  /// Their blood group.
  blood,
}

/// «نعم» with what, «لا يوجد» or «لا أعرف»: three answers a doctor reads
/// differently, and none of them is no answer.
enum HealthSay {
  /// There is something.
  items,

  /// There is nothing.
  none,

  /// They do not know.
  unknown,
}

/// The most of one question's items the server keeps.
const healthItemsMax = 30;

/// The longest item, in characters.
const healthItemMax = 120;

/// The blood groups as the server writes them, in the order drawn; the last
/// is «لا أعرف».
const List<String> bloodGroups = [
  'O+',
  'O-',
  'A+',
  'A-',
  'B+',
  'B-',
  'AB+',
  'AB-',
  bloodUnknown,
];

/// «لا أعرف» among the [bloodGroups].
const bloodUnknown = 'unknown';

/// One question's answer.
@immutable
class HealthAnswer {
  /// Says [say], with [items] when there is something.
  const new(this.say, [this.items = const []]);

  /// From a kept answer or the server's.
  factory of(Json json) => HealthAnswer(
    HealthSay.values.byName(json['says']! as String),
    [for (final item in json['items']! as List) item as String],
  );

  /// Which of the three.
  final HealthSay say;

  /// What there is; empty unless [say] is [HealthSay.items].
  final List<String> items;

  /// As the server takes it.
  Json toJson() => {'says': say.name, 'items': items};

  @override
  bool operator ==(Object other) =>
      other is HealthAnswer &&
      other.say == say &&
      listEquals(other.items, items);

  @override
  int get hashCode => Object.hash(say, Object.hashAll(items));
}

/// One question answered anew. Only it is sent on return of the connection:
/// what another phone changed meanwhile stays.
@immutable
class HealthChange {
  /// [topic], other than the blood group, is now [answer].
  const new(this.topic, HealthAnswer this.answer) : blood = null;

  /// The blood group is now [blood].
  const new ofBlood(String this.blood)
    : topic = HealthTopic.blood,
      answer = null;

  /// As kept while it waits.
  factory of(Json json) => switch (json['blood']) {
    final String blood => HealthChange.ofBlood(blood),
    _ => HealthChange(
      HealthTopic.values.byName(json['topic']! as String),
      HealthAnswer.of(json['answer']! as Json),
    ),
  };

  /// Which question.
  final HealthTopic topic;

  /// Its answer; null for the blood group.
  final HealthAnswer? answer;

  /// The blood group; null for the others.
  final String? blood;

  /// As it is kept.
  Json toJson() => {
    'topic': topic.name,
    'answer': ?answer?.toJson(),
    'blood': ?blood,
  };
}

/// A clinic of the person's, and whether it sees the answers.
typedef HealthClinic = ({String id, String name, bool sees});

/// What was said of a person's health.
@immutable
class PersonHealth {
  /// The answers; null where none was given.
  const new({
    this.answers = const {},
    this.blood,
    this.readOnly = false,
    this.version = 0,
    this.clinics = const [],
    this.missing = const [],
  });

  /// From the server's model.
  factory of(api.PersonHealth health) => PersonHealth(
    answers: {
      for (final (topic, answer) in [
        (HealthTopic.allergies, health.allergies),
        (HealthTopic.chronic, health.chronic),
        (HealthTopic.medicines, health.medicines),
      ])
        if (answer != null)
          topic: HealthAnswer(
            HealthSay.values.byName(answer.says.toJson()),
            answer.items,
          ),
    },
    blood: health.blood?.toJson(),
    readOnly: health.readOnly,
    version: health.version,
    clinics: [
      for (final clinic in health.sharedWith)
        (id: clinic.clinicId, name: clinic.name, sees: clinic.onValue),
    ],
    missing: health.unavailable,
  );

  /// By question, without the blood group.
  final Map<HealthTopic, HealthAnswer> answers;

  /// One of [bloodGroups].
  final String? blood;

  /// An adult's own answers, written in their account.
  final bool readOnly;

  /// Sent back with a change.
  final int version;

  /// The person's clinics.
  final List<HealthClinic> clinics;

  /// Clinics that did not answer.
  final List<String> missing;

  /// Nothing was answered yet.
  bool get blank => answers.isEmpty && blood == null;

  /// Whether [change] is already so.
  bool has(HealthChange change) => change.topic == HealthTopic.blood
      ? blood == change.blood
      : answers[change.topic] == change.answer;

  /// With [change] made.
  PersonHealth changed(HealthChange change) => PersonHealth(
    answers: {...answers, change.topic: ?change.answer},
    blood: change.blood ?? blood,
    readOnly: readOnly,
    version: version,
    clinics: clinics,
    missing: missing,
  );
}

/// Whose work a reading of the file was, of the clinic's roles.
enum OpeningRole {
  /// A doctor.
  doctor,

  /// A doctor's assistant.
  assistant,

  /// Reception.
  reception,

  /// The clinic's owner.
  owner,

  /// The accountant.
  accountant,

  /// Shifa's support, at the clinic's request.
  support,
}

/// One line of «من فتح ملفي»: a role, never a name.
typedef FileOpening = ({DateTime day, OpeningRole role, String clinicName});

/// Some of them, the newest first; `next` asks for the ones before, and
/// `missing` are the clinics that did not answer.
typedef FileOpenings = ({
  List<FileOpening> items,
  String? next,
  List<String> missing,
});
