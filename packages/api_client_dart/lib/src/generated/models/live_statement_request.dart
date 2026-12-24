// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'live_statement_request.g.dart';

@JsonSerializable()
class LiveStatementRequest {
  const LiveStatementRequest({required this.onValue});

  factory LiveStatementRequest.fromJson(Map<String, Object?> json) =>
      _$LiveStatementRequestFromJson(json);

  /// The name has been replaced because it contains a keyword. Original name: `on`.
  @JsonKey(name: 'on')
  final bool onValue;

  Map<String, Object?> toJson() => _$LiveStatementRequestToJson(this);
}
