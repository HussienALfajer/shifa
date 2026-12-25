import 'package:api_client_dart/api_client_dart.dart' as api;
import 'package:flutter/foundation.dart';
import 'package:patient_app/src/api/answers.dart';
import 'package:patient_app/src/core/ids.dart';
import 'package:patient_app/src/data/family/family_person.dart';
import 'package:patient_app/src/data/store/patient_store.dart';

/// What is typed about a person: the holder or one of the family.
@immutable
class PersonDraft {
  /// A person as typed.
  const new({
    required this.name,
    required this.female,
    required this.birthDate,
    this.relation = Relation.other,
  });

  /// Their name.
  final NameParts name;

  /// Whether a woman or a girl.
  final bool female;

  /// «2018-05-02».
  final String birthDate;

  /// What the holder calls them; without meaning for the holder.
  final Relation relation;
}

/// How a chart on the proven number stands.
enum FoundChartStatus {
  /// It can be linked.
  free,

  /// Linked to somebody of this account.
  linked,

  /// Three tries were wrong: only reception links it.
  receptionNeeded,
}

/// A chart on the proven number: a given name and a clinic, no more.
@immutable
class ChartOnMyNumber {
  /// The chart [id].
  const new({
    required this.id,
    required this.givenName,
    required this.clinicName,
    required this.status,
    this.clinicPhone,
  });

  /// From the server's model.
  factory of(api.FoundChart chart) => ChartOnMyNumber(
    id: chart.id,
    givenName: chart.givenName,
    clinicName: chart.clinicName,
    clinicPhone: chart.clinicPhone,
    status: switch (chart.state) {
      api.FoundChartState.free => FoundChartStatus.free,
      api.FoundChartState.linked => FoundChartStatus.linked,
      api.FoundChartState.receptionNeeded => FoundChartStatus.receptionNeeded,
    },
  );

  /// An id for this account alone.
  final String id;

  /// The first name on it.
  final String givenName;

  /// The clinic.
  final String clinicName;

  /// Where the clinic answers.
  final String? clinicPhone;

  /// How it stands.
  final FoundChartStatus status;
}

/// Somebody who sees the holder's file from their own account.
@immutable
class FileViewer {
  /// The viewer [id].
  const new({
    required this.id,
    required this.relation,
    required this.since,
    required this.fromOwnPhone,
    this.name,
  });

  /// From the server's model.
  factory of(api.FileViewer viewer) => FileViewer(
    id: viewer.id,
    name: viewer.name,
    relation: relationOf(viewer.relation),
    since: viewer.since,
    fromOwnPhone: viewer.way == api.ConsentWay.ownPhone,
  );

  /// Ends with it.
  final String id;

  /// The name they gave themselves; null when they gave none.
  final String? name;

  /// What they call the holder.
  final Relation relation;

  /// Since when.
  final DateTime since;

  /// Agreed by a code from the holder's phone, not at reception.
  final bool fromOwnPhone;
}

/// Who sees the holder's file, and the clinics that did not answer.
typedef ViewersNow = ({List<FileViewer> viewers, List<String> missing});

/// The family, the charts linked to it and who sees whose file.
class FamilyRepository {
  /// Asks [_api].
  const new(this._api);

  final api.CoreClient _api;

  /// Everyone, as the server sent it.
  Future<Json> persons() async =>
      plainJson(await answerOf(_api.patientPersons()));

  /// Says who the holder is. [version] is 0 the first time.
  Future<void> saveSelf(PersonDraft draft, {required int version}) => answerOf(
    _api.patientSelfSave(
      body: api.SaveSelfRequest(
        name: _name(draft.name),
        sex: _sex(draft),
        birthDate: draft.birthDate,
        expectVersion: version,
      ),
    ),
  );

  /// Adds [draft] to the family, once for each [commandId].
  Future<FamilyPerson> add(PersonDraft draft, {required String commandId}) =>
      answerOf(
        _api.patientPersonAdd(
          body: api.AddAccountPerson(
            commandId: commandId,
            name: _name(draft.name),
            sex: _sex(draft),
            birthDate: draft.birthDate,
            relation: _relation(draft.relation),
          ),
        ),
      ).then(FamilyPerson.of);

  /// Corrects [person].
  Future<FamilyPerson> change(FamilyPerson person, PersonDraft draft) =>
      answerOf(
        _api.patientPersonChange(
          id: person.id,
          body: api.ChangeAccountPerson(
            commandId: newId(),
            name: _name(draft.name),
            sex: _sex(draft),
            birthDate: draft.birthDate,
            relation: _relation(draft.relation),
            expectVersion: person.version,
          ),
        ),
      ).then(FamilyPerson.of);

  /// Takes the person [id] out of the family.
  Future<void> remove(String id) => answerOf(_api.patientPersonRemove(id: id));

  /// Ends the link [id]; the clinic keeps its chart.
  Future<void> endLink(String id) => answerOf(_api.patientLinkEnd(id: id));

  /// The charts on the proven number, and the clinics that did not answer.
  Future<(List<ChartOnMyNumber>, List<String>)> chartsOnMyNumber() async {
    final found = await answerOf(_api.patientChartsFound());
    return (
      [for (final chart in found.items) ChartOnMyNumber.of(chart)],
      found.unavailable,
    );
  }

  /// Links the chart [chartId] to [personId] by the birth year.
  Future<ClinicLink> linkChart(
    String chartId, {
    required String personId,
    required int birthYear,
  }) => answerOf(
    _api.patientChartLink(
      id: chartId,
      body: api.LinkFoundChart(
        commandId: newId(),
        personId: personId,
        birthYear: birthYear,
      ),
    ),
  ).then(ClinicLink.of);

  /// Opens the file of [personId] with the [code] they read out.
  Future<FamilyPerson> typeConsentCode(String personId, String code) =>
      answerOf(
        _api.patientConsentCodeType(
          id: personId,
          body: api.TypeConsentCode(commandId: newId(), code: code),
        ),
      ).then(FamilyPerson.of);

  /// A code that lets one relative see the holder's file; a new one ends the
  /// one before.
  Future<({String code, DateTime expiresAt})> giveConsentCode() async {
    final code = await answerOf(
      _api.patientConsentCodeGive(
        body: api.ConsentCodeRequest(commandId: newId()),
      ),
    );
    return (code: code.code, expiresAt: code.expiresAt);
  }

  /// Ends the code that waits.
  Future<void> endConsentCode() => answerOf(_api.patientConsentCodeEnd());

  /// Who sees the holder's file.
  Future<ViewersNow> fileViewers() async =>
      _viewers(await answerOf(_api.patientFileViewers()));

  /// Closes the holder's file to the viewer [id], who is told nothing.
  Future<ViewersNow> endConsent(String id) async => _viewers(
    await answerOf(
      _api.patientConsentEnd(
        id: id,
        body: api.ConsentCodeRequest(commandId: newId()),
      ),
    ),
  );

  static ViewersNow _viewers(api.FileViewerList list) => (
    viewers: [for (final viewer in list.items) FileViewer.of(viewer)],
    missing: list.unavailable,
  );

  static api.NewPersonName _name(NameParts name) => api.NewPersonName(
    given: name.given,
    father: name.father,
    family: name.family,
  );

  static api.Sex _sex(PersonDraft draft) =>
      draft.female ? api.Sex.female : api.Sex.male;

  static api.FamilyRelation _relation(Relation relation) => switch (relation) {
    Relation.child => api.FamilyRelation.child,
    Relation.parent => api.FamilyRelation.parent,
    Relation.spouse => api.FamilyRelation.spouse,
    Relation.sibling => api.FamilyRelation.sibling,
    Relation.self || Relation.other => api.FamilyRelation.other,
  };
}
