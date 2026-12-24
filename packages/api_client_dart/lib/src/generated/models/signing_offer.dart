// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'signing_choice.dart';

part 'signing_offer.g.dart';

@JsonSerializable()
class SigningOffer {
  const SigningOffer({
    required this.defaultValue,
    required this.imageAvailable,
  });

  factory SigningOffer.fromJson(Map<String, Object?> json) =>
      _$SigningOfferFromJson(json);

  /// The name has been replaced because it contains a keyword. Original name: `default`.
  @JsonKey(name: 'default')
  final SigningChoice defaultValue;
  final bool imageAvailable;

  Map<String, Object?> toJson() => _$SigningOfferToJson(this);
}
