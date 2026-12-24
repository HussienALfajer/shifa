// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'report_addressees.g.dart';

@JsonSerializable()
class ReportAddressees {
  const ReportAddressees({required this.items});

  factory ReportAddressees.fromJson(Map<String, Object?> json) =>
      _$ReportAddresseesFromJson(json);

  final List<String> items;

  Map<String, Object?> toJson() => _$ReportAddresseesToJson(this);
}
