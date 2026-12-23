// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'doctor_phrase.dart';
import 'platform_phrase.dart';

part 'phrase_section.g.dart';

@JsonSerializable()
class PhraseSection {
  const PhraseSection({
    required this.count,
    required this.limit,
    required this.linkId,
    required this.mine,
    required this.platform,
  });

  factory PhraseSection.fromJson(Map<String, Object?> json) =>
      _$PhraseSectionFromJson(json);

  final int count;
  final int limit;
  final String linkId;
  final List<DoctorPhrase> mine;
  final List<PlatformPhrase> platform;

  Map<String, Object?> toJson() => _$PhraseSectionToJson(this);
}
