// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';
import 'service_change_kind.dart';

part 'service_change.g.dart';

@JsonSerializable()
class ServiceChange {
  const ServiceChange({
    required this.at,
    required this.branchId,
    required this.byName,
    required this.from,
    required this.kind,
    required this.to,
  });

  factory ServiceChange.fromJson(Map<String, Object?> json) =>
      _$ServiceChangeFromJson(json);

  final DateTime at;
  @JsonKey(includeIfNull: true)
  final String? branchId;
  @JsonKey(includeIfNull: true)
  final String? byName;
  @JsonKey(includeIfNull: true)
  final Money? from;
  final ServiceChangeKind kind;
  @JsonKey(includeIfNull: true)
  final Money? to;

  Map<String, Object?> toJson() => _$ServiceChangeToJson(this);
}
