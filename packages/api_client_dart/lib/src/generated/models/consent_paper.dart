// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'consent_kind.dart';
import 'consent_paper_how.dart';
import 'consent_signer.dart';
import 'consent_treatment.dart';
import 'consent_words.dart';

part 'consent_paper.g.dart';

@JsonSerializable()
class ConsentPaper {
  const ConsentPaper({
    required this.how,
    required this.items,
    required this.kind,
    required this.line,
    required this.presentName,
    required this.reason,
    required this.signedAt,
    required this.signedBy,
    required this.signedOn,
    required this.text,
  });

  factory ConsentPaper.fromJson(Map<String, Object?> json) =>
      _$ConsentPaperFromJson(json);

  final ConsentPaperHow how;
  final List<ConsentTreatment> items;
  final ConsentKind kind;
  @JsonKey(includeIfNull: true)
  final String? line;
  @JsonKey(includeIfNull: true)
  final String? presentName;
  @JsonKey(includeIfNull: true)
  final String? reason;
  @JsonKey(includeIfNull: true)
  final DateTime? signedAt;
  @JsonKey(includeIfNull: true)
  final ConsentSigner? signedBy;
  @JsonKey(includeIfNull: true)
  final String? signedOn;
  @JsonKey(includeIfNull: true)
  final ConsentWords? text;

  Map<String, Object?> toJson() => _$ConsentPaperToJson(this);
}
