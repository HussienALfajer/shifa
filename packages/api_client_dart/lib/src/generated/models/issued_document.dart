// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'clinical_action.dart';
import 'document_cancelled.dart';
import 'document_kind.dart';
import 'document_number.dart';
import 'document_printed.dart';
import 'document_ref.dart';
import 'document_state.dart';
import 'release.dart';
import 'stored_copy_state.dart';
import 'visit_doctor.dart';

part 'issued_document.g.dart';

@JsonSerializable()
class IssuedDocument {
  const IssuedDocument({
    required this.allowed,
    required this.cancelled,
    required this.doctor,
    required this.id,
    required this.issuedAt,
    required this.kind,
    required this.number,
    required this.printed,
    required this.release,
    required this.replacedBy,
    required this.replaces,
    required this.state,
    required this.storedCopy,
  });

  factory IssuedDocument.fromJson(Map<String, Object?> json) =>
      _$IssuedDocumentFromJson(json);

  final List<ClinicalAction> allowed;
  @JsonKey(includeIfNull: true)
  final DocumentCancelled? cancelled;
  final VisitDoctor doctor;
  final String id;
  final DateTime issuedAt;
  final DocumentKind kind;
  final DocumentNumber number;
  @JsonKey(includeIfNull: true)
  final DocumentPrinted? printed;
  final Release release;
  @JsonKey(includeIfNull: true)
  final DocumentRef? replacedBy;
  @JsonKey(includeIfNull: true)
  final DocumentRef? replaces;
  final DocumentState state;
  final StoredCopyState storedCopy;

  Map<String, Object?> toJson() => _$IssuedDocumentToJson(this);
}
