// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'service.dart';

part 'service_rows.g.dart';

@JsonSerializable()
class ServiceRows {
  const ServiceRows({required this.items});

  factory ServiceRows.fromJson(Map<String, Object?> json) =>
      _$ServiceRowsFromJson(json);

  final List<Service> items;

  Map<String, Object?> toJson() => _$ServiceRowsToJson(this);
}
