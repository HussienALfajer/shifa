// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'home_new_papers.g.dart';

@JsonSerializable()
class HomeNewPapers {
  const HomeNewPapers({
    required this.clinicName,
    required this.count,
    required this.personId,
  });

  factory HomeNewPapers.fromJson(Map<String, Object?> json) =>
      _$HomeNewPapersFromJson(json);

  final String clinicName;
  final int count;
  final String personId;

  Map<String, Object?> toJson() => _$HomeNewPapersToJson(this);
}
