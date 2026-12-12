// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'service_type_moved.g.dart';

@JsonSerializable()
class ServiceTypeMoved {
  const ServiceTypeMoved({required this.fromServiceId, required this.typeId});

  factory ServiceTypeMoved.fromJson(Map<String, Object?> json) =>
      _$ServiceTypeMovedFromJson(json);

  final String fromServiceId;
  final String typeId;

  Map<String, Object?> toJson() => _$ServiceTypeMovedToJson(this);
}
