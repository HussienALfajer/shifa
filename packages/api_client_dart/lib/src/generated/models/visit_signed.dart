// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'visit_signed.g.dart';

@JsonSerializable()
class VisitSigned {
  const VisitSigned({required this.at, required this.byName});

  factory VisitSigned.fromJson(Map<String, Object?> json) =>
      _$VisitSignedFromJson(json);

  final DateTime at;
  final String byName;

  Map<String, Object?> toJson() => _$VisitSignedToJson(this);
}
