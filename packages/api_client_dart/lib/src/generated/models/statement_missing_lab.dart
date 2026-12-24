// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'statement_missing_lab.g.dart';

@JsonSerializable()
class StatementMissingLab {
  const StatementMissingLab({
    required this.invoiceId,
    required this.onValue,
    required this.service,
  });

  factory StatementMissingLab.fromJson(Map<String, Object?> json) =>
      _$StatementMissingLabFromJson(json);

  final String invoiceId;

  /// The name has been replaced because it contains a keyword. Original name: `on`.
  @JsonKey(name: 'on')
  final String onValue;
  final String service;

  Map<String, Object?> toJson() => _$StatementMissingLabToJson(this);
}
